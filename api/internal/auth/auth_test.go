package auth

import (
	"context"
	"crypto/ecdsa"
	"crypto/elliptic"
	"crypto/rand"
	"encoding/base64"
	"encoding/json"
	"net/http"
	"net/http/httptest"
	"sync/atomic"
	"testing"
	"time"

	"github.com/golang-jwt/jwt/v5"
)

func claims(iss string, exp time.Time) jwt.MapClaims {
	return jwt.MapClaims{
		"sub": "11111111-1111-1111-1111-111111111111",
		"aud": "authenticated",
		"iss": iss,
		"exp": exp.Unix(),
	}
}

func jwksServer(t *testing.T, kid string, pub *ecdsa.PublicKey, hits *atomic.Int32) *httptest.Server {
	t.Helper()
	raw, err := pub.Bytes()
	if err != nil {
		t.Fatal(err)
	}
	enc := base64.RawURLEncoding.EncodeToString
	srv := httptest.NewServer(http.HandlerFunc(func(w http.ResponseWriter, r *http.Request) {
		if r.URL.Path != "/auth/v1/.well-known/jwks.json" {
			http.NotFound(w, r)
			return
		}
		hits.Add(1)
		_ = json.NewEncoder(w).Encode(map[string]any{"keys": []map[string]string{{
			"kid": kid, "kty": "EC", "crv": "P-256", "alg": "ES256",
			"x": enc(raw[1:33]), "y": enc(raw[33:]),
		}}})
	}))
	t.Cleanup(srv.Close)
	return srv
}

func TestVerifyES256FromJWKS(t *testing.T) {
	key, _ := ecdsa.GenerateKey(elliptic.P256(), rand.Reader)
	var hits atomic.Int32
	srv := jwksServer(t, "k1", &key.PublicKey, &hits)
	v, err := NewVerifier(Config{SupabaseURL: srv.URL + "/"})
	if err != nil {
		t.Fatal(err)
	}
	iss := srv.URL + "/auth/v1"

	sign := func(c jwt.MapClaims, kid string, k *ecdsa.PrivateKey) string {
		tok := jwt.NewWithClaims(jwt.SigningMethodES256, c)
		tok.Header["kid"] = kid
		s, err := tok.SignedString(k)
		if err != nil {
			t.Fatal(err)
		}
		return s
	}

	good := sign(claims(iss, time.Now().Add(time.Hour)), "k1", key)
	for range 3 {
		sub, err := v.Verify(context.Background(), good)
		if err != nil || sub != "11111111-1111-1111-1111-111111111111" {
			t.Fatalf("sub %q err %v", sub, err)
		}
	}
	if hits.Load() != 1 {
		t.Fatalf("keys fetched %d times, want 1 (cached)", hits.Load())
	}

	other, _ := ecdsa.GenerateKey(elliptic.P256(), rand.Reader)
	bad := map[string]string{
		"expired":      sign(claims(iss, time.Now().Add(-time.Hour)), "k1", key),
		"wrong issuer": sign(claims("https://evil.example/auth/v1", time.Now().Add(time.Hour)), "k1", key),
		"wrong key":    sign(claims(iss, time.Now().Add(time.Hour)), "k1", other),
		"unknown kid":  sign(claims(iss, time.Now().Add(time.Hour)), "k2", key),
		"garbage":      "not.a.jwt",
	}
	noAud := claims(iss, time.Now().Add(time.Hour))
	noAud["aud"] = "anon"
	bad["wrong audience"] = sign(noAud, "k1", key)
	hs, _ := jwt.NewWithClaims(jwt.SigningMethodHS256, claims(iss, time.Now().Add(time.Hour))).SignedString([]byte("s"))
	bad["HS256 without a configured secret"] = hs
	for name, tok := range bad {
		if _, err := v.Verify(context.Background(), tok); err != ErrUnauthorized {
			t.Errorf("%s: err = %v, want ErrUnauthorized", name, err)
		}
	}
}

func TestVerifyHS256WhenSecretSet(t *testing.T) {
	v, _ := NewVerifier(Config{SupabaseURL: "http://127.0.0.1:54321", HMACSecret: "local-secret-at-least-32-characters-long"})
	c := claims("http://127.0.0.1:54321/auth/v1", time.Now().Add(time.Hour))
	tok, _ := jwt.NewWithClaims(jwt.SigningMethodHS256, c).SignedString([]byte("local-secret-at-least-32-characters-long"))
	if _, err := v.Verify(context.Background(), tok); err != nil {
		t.Fatal(err)
	}
	forged, _ := jwt.NewWithClaims(jwt.SigningMethodHS256, c).SignedString([]byte("guessed"))
	if _, err := v.Verify(context.Background(), forged); err != ErrUnauthorized {
		t.Fatalf("forged: %v", err)
	}
}

func TestBearerToken(t *testing.T) {
	r := httptest.NewRequest(http.MethodGet, "/", nil)
	if _, ok := BearerToken(r); ok {
		t.Fatal("no header")
	}
	r.Header.Set("Authorization", "bearer abc")
	if tok, ok := BearerToken(r); !ok || tok != "abc" {
		t.Fatalf("got %q", tok)
	}
	r.Header.Set("Authorization", "Basic abc")
	if _, ok := BearerToken(r); ok {
		t.Fatal("basic accepted")
	}
}

func TestNewVerifierNeedsURL(t *testing.T) {
	if _, err := NewVerifier(Config{}); err == nil {
		t.Fatal("want error")
	}
}
