// Package auth checks the Supabase access token sent with every API call.
//
// The web app signs in with supabase-js and sends its access token as
// "Authorization: Bearer <jwt>". Hosted Supabase projects sign tokens with
// asymmetric keys published at <SUPABASE_URL>/auth/v1/.well-known/jwks.json,
// so the API needs no shared secret. The local Supabase CLI stack can still
// sign with a shared HS256 secret, which SUPABASE_JWT_SECRET enables.
package auth

import (
	"context"
	"crypto/ecdsa"
	"crypto/elliptic"
	"crypto/rsa"
	"encoding/base64"
	"encoding/json"
	"errors"
	"fmt"
	"math/big"
	"net/http"
	"strings"
	"sync"
	"time"

	"github.com/golang-jwt/jwt/v5"
)

// ErrUnauthorized covers every bad, missing or expired token.
var ErrUnauthorized = errors.New("sign in again")

// Verifier checks Supabase access tokens.
type Verifier struct {
	issuer   string
	audience string
	secret   []byte
	keys     *jwks
}

// Config configures a Verifier.
type Config struct {
	// SupabaseURL is the project URL, e.g. https://abc.supabase.co.
	SupabaseURL string
	// HMACSecret enables HS256 tokens (local CLI stack, legacy projects).
	HMACSecret string
	// HTTPClient fetches the JWKS; nil uses a client with a 5 s timeout.
	HTTPClient *http.Client
}

// NewVerifier builds a verifier for one Supabase project.
func NewVerifier(cfg Config) (*Verifier, error) {
	base := strings.TrimRight(cfg.SupabaseURL, "/")
	if base == "" {
		return nil, errors.New("auth: SUPABASE_URL is required")
	}
	client := cfg.HTTPClient
	if client == nil {
		client = &http.Client{Timeout: 5 * time.Second}
	}
	v := &Verifier{
		issuer:   base + "/auth/v1",
		audience: "authenticated",
		keys:     &jwks{url: base + "/auth/v1/.well-known/jwks.json", client: client},
	}
	if cfg.HMACSecret != "" {
		v.secret = []byte(cfg.HMACSecret)
	}
	return v, nil
}

// Verify checks a token's signature, issuer, audience and expiry, and
// returns the user ID (the "sub" claim).
func (v *Verifier) Verify(ctx context.Context, token string) (string, error) {
	methods := []string{"ES256", "RS256"}
	if v.secret != nil {
		methods = append(methods, "HS256")
	}
	parsed, err := jwt.Parse(token, func(t *jwt.Token) (any, error) {
		if t.Method.Alg() == "HS256" {
			return v.secret, nil
		}
		kid, _ := t.Header["kid"].(string)
		return v.keys.get(ctx, kid)
	},
		jwt.WithValidMethods(methods),
		jwt.WithIssuer(v.issuer),
		jwt.WithAudience(v.audience),
		jwt.WithExpirationRequired(),
		jwt.WithLeeway(30*time.Second),
	)
	if err != nil || !parsed.Valid {
		return "", ErrUnauthorized
	}
	sub, err := parsed.Claims.GetSubject()
	if err != nil || sub == "" {
		return "", ErrUnauthorized
	}
	return sub, nil
}

// jwks caches the project's public signing keys. Keys are refetched every
// 10 minutes, or sooner when a token names a key we haven't seen (key
// rotation), at most once a minute.
type jwks struct {
	url    string
	client *http.Client

	mu        sync.Mutex
	keys      map[string]any
	fetched   time.Time
	lastTried time.Time
}

func (k *jwks) get(ctx context.Context, kid string) (any, error) {
	k.mu.Lock()
	defer k.mu.Unlock()
	if key, ok := k.keys[kid]; ok && time.Since(k.fetched) < 10*time.Minute {
		return key, nil
	}
	if time.Since(k.lastTried) > time.Minute || k.keys == nil {
		k.lastTried = time.Now()
		if keys, err := k.fetch(ctx); err == nil {
			k.keys, k.fetched = keys, time.Now()
		} else if k.keys == nil {
			return nil, err
		}
	}
	if key, ok := k.keys[kid]; ok {
		return key, nil
	}
	return nil, fmt.Errorf("auth: unknown signing key %q", kid)
}

type jwk struct {
	Kid string `json:"kid"`
	Kty string `json:"kty"`
	Crv string `json:"crv"`
	X   string `json:"x"`
	Y   string `json:"y"`
	N   string `json:"n"`
	E   string `json:"e"`
}

func (k *jwks) fetch(ctx context.Context) (map[string]any, error) {
	req, err := http.NewRequestWithContext(ctx, http.MethodGet, k.url, nil)
	if err != nil {
		return nil, err
	}
	resp, err := k.client.Do(req)
	if err != nil {
		return nil, fmt.Errorf("auth: fetch keys: %w", err)
	}
	defer resp.Body.Close()
	if resp.StatusCode != http.StatusOK {
		return nil, fmt.Errorf("auth: fetch keys: %s", resp.Status)
	}
	var body struct {
		Keys []jwk `json:"keys"`
	}
	if err := json.NewDecoder(http.MaxBytesReader(nil, resp.Body, 1<<20)).Decode(&body); err != nil {
		return nil, fmt.Errorf("auth: decode keys: %w", err)
	}
	keys := map[string]any{}
	for _, j := range body.Keys {
		if key, err := j.publicKey(); err == nil {
			keys[j.Kid] = key
		}
	}
	return keys, nil
}

func (j jwk) publicKey() (any, error) {
	dec := base64.RawURLEncoding.DecodeString
	switch j.Kty {
	case "EC":
		if j.Crv != "P-256" {
			return nil, fmt.Errorf("unsupported curve %q", j.Crv)
		}
		x, err := dec(j.X)
		if err != nil {
			return nil, err
		}
		y, err := dec(j.Y)
		if err != nil {
			return nil, err
		}
		if len(x) != 32 || len(y) != 32 {
			return nil, errors.New("bad P-256 point")
		}
		raw := append(append([]byte{4}, x...), y...)
		return ecdsa.ParseUncompressedPublicKey(elliptic.P256(), raw)
	case "RSA":
		n, err := dec(j.N)
		if err != nil {
			return nil, err
		}
		e, err := dec(j.E)
		if err != nil {
			return nil, err
		}
		return &rsa.PublicKey{N: new(big.Int).SetBytes(n), E: int(new(big.Int).SetBytes(e).Int64())}, nil
	}
	return nil, fmt.Errorf("unsupported key type %q", j.Kty)
}

type ctxKey struct{}

// WithUser stores the signed-in user's ID in a context.
func WithUser(ctx context.Context, userID string) context.Context {
	return context.WithValue(ctx, ctxKey{}, userID)
}

// User returns the signed-in user's ID from a context.
func User(ctx context.Context) (string, bool) {
	id, ok := ctx.Value(ctxKey{}).(string)
	return id, ok && id != ""
}

// BearerToken pulls the token out of an Authorization header.
func BearerToken(r *http.Request) (string, bool) {
	h := r.Header.Get("Authorization")
	const prefix = "bearer "
	if len(h) <= len(prefix) || !strings.EqualFold(h[:len(prefix)], prefix) {
		return "", false
	}
	return strings.TrimSpace(h[len(prefix):]), true
}
