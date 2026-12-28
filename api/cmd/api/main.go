// Command api runs the Elevate HTTP API.
//
// It is a plain net/http server that listens on $PORT, so it runs the same
// way locally (`go run ./cmd/api`), on Vercel's Go runtime, or in a container.
//
// Environment:
//
//	DATABASE_URL         Postgres connection string (Supabase pooler)
//	SUPABASE_URL         project URL; the API fetches token signing keys from it
//	SUPABASE_JWT_SECRET  optional, local CLI stack only (HS256 tokens)
//	PORT                 default 8080
//
// Without DATABASE_URL and SUPABASE_URL only /api/health and
// the demo (/api/demo) answer.
package main

import (
	"context"
	"errors"
	"log/slog"
	"net/http"
	"os"
	"os/signal"
	"syscall"
	"time"
	_ "time/tzdata" // household time zones work even where the OS has no zone files

	"github.com/pixelpatches/elevate-beta/api/internal/auth"
	"github.com/pixelpatches/elevate-beta/api/internal/httpapi"
	"github.com/pixelpatches/elevate-beta/api/internal/store"
)

func main() {
	logger := slog.New(slog.NewJSONHandler(os.Stdout, nil))

	port := os.Getenv("PORT")
	if port == "" {
		port = "8080"
	}

	ctx, stop := signal.NotifyContext(context.Background(), os.Interrupt, syscall.SIGTERM)
	defer stop()

	cfg := httpapi.Config{Version: version(), Logger: logger}
	if url := os.Getenv("DATABASE_URL"); url != "" {
		db, err := store.Open(ctx, url)
		if err != nil {
			logger.Error("database", "err", err)
			os.Exit(1)
		}
		defer db.Close()
		cfg.Store = db
	}
	if url := os.Getenv("SUPABASE_URL"); url != "" {
		v, err := auth.NewVerifier(auth.Config{SupabaseURL: url, HMACSecret: os.Getenv("SUPABASE_JWT_SECRET")})
		if err != nil {
			logger.Error("auth", "err", err)
			os.Exit(1)
		}
		cfg.Auth = v
	}
	if cfg.Store == nil || cfg.Auth == nil {
		logger.Warn("DATABASE_URL or SUPABASE_URL not set: only /api/health and /api/demo will answer")
	}

	srv := &http.Server{
		Addr:              ":" + port,
		Handler:           httpapi.NewServer(cfg),
		ReadHeaderTimeout: 5 * time.Second,
	}

	go func() {
		logger.Info("api listening", "addr", srv.Addr)
		if err := srv.ListenAndServe(); err != nil && !errors.Is(err, http.ErrServerClosed) {
			logger.Error("server stopped", "err", err)
			os.Exit(1)
		}
	}()

	<-ctx.Done()
	shutdownCtx, cancel := context.WithTimeout(context.Background(), 10*time.Second)
	defer cancel()
	if err := srv.Shutdown(shutdownCtx); err != nil {
		logger.Error("shutdown", "err", err)
	}
}

// version reports the deployed commit. Vercel sets VERCEL_GIT_COMMIT_SHA.
func version() string {
	if sha := os.Getenv("VERCEL_GIT_COMMIT_SHA"); sha != "" {
		return sha
	}
	return "dev"
}
