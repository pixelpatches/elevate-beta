// Package storetest gives tests a real Postgres with every migration
// applied. Tests that use it are skipped unless TEST_DATABASE_URL points at
// a Postgres server the tests may create databases on, for example
//
//	TEST_DATABASE_URL=postgres://postgres:postgres@localhost:5432/postgres go test ./...
//
// CI runs them against a throwaway postgres:17 service.
package storetest

import (
	"context"
	"fmt"
	"net/url"
	"os"
	"path/filepath"
	"runtime"
	"sort"
	"sync"
	"testing"

	"github.com/jackc/pgx/v5"

	"github.com/pixelpatches/elevate-beta/api/internal/store"
)

var (
	once   sync.Once
	dbURL  string
	setErr error
)

// Open returns a Store on a fresh database named elevate_test_<name>,
// created once per test binary. Each test should make its own household so
// tests never see each other's rows.
func Open(t *testing.T, name string) *store.Store {
	t.Helper()
	admin := os.Getenv("TEST_DATABASE_URL")
	if admin == "" {
		t.Skip("TEST_DATABASE_URL not set; skipping database test")
	}
	once.Do(func() { dbURL, setErr = create(admin, "elevate_test_"+name) })
	if setErr != nil {
		t.Fatalf("set up test database: %v", setErr)
	}
	s, err := store.Open(context.Background(), dbURL)
	if err != nil {
		t.Fatal(err)
	}
	t.Cleanup(s.Close)
	return s
}

func create(admin, db string) (string, error) {
	ctx := context.Background()
	conn, err := pgx.Connect(ctx, admin)
	if err != nil {
		return "", err
	}
	defer conn.Close(ctx)
	ident := pgx.Identifier{db}.Sanitize()
	if _, err := conn.Exec(ctx, "drop database if exists "+ident+" with (force)"); err != nil {
		return "", err
	}
	if _, err := conn.Exec(ctx, "create database "+ident); err != nil {
		return "", err
	}

	dbURL, err := withDatabase(admin, db)
	if err != nil {
		return "", err
	}
	tconn, err := pgx.Connect(ctx, dbURL)
	if err != nil {
		return "", err
	}
	defer tconn.Close(ctx)

	_, here, _, _ := runtime.Caller(0)
	storeDir := filepath.Join(filepath.Dir(here), "..")
	files := []string{filepath.Join(storeDir, "supabase_stub.sql")}
	migrations, err := filepath.Glob(filepath.Join(storeDir, "..", "..", "..", "supabase", "migrations", "*.sql"))
	if err != nil {
		return "", err
	}
	sort.Strings(migrations)
	files = append(files, migrations...)
	for _, f := range files {
		sql, err := os.ReadFile(f)
		if err != nil {
			return "", err
		}
		// No arguments, so pgx uses the simple protocol, which allows many
		// statements in one call.
		if _, err := tconn.Exec(ctx, string(sql)); err != nil {
			return "", fmt.Errorf("%s: %w", filepath.Base(f), err)
		}
	}
	return dbURL, nil
}

// withDatabase swaps the database name in a postgres:// URL.
func withDatabase(admin, db string) (string, error) {
	u, err := url.Parse(admin)
	if err != nil || (u.Scheme != "postgres" && u.Scheme != "postgresql") {
		return "", fmt.Errorf("TEST_DATABASE_URL must be a postgres:// URL")
	}
	u.Path = "/" + db
	return u.String(), nil
}

// Users creates rows in the stub auth.users table, standing in for
// Supabase Auth sign-ups.
type Users struct{ Store *store.Store }

// EnsureUser adds a user ID to auth.users.
func (u Users) EnsureUser(id string) error {
	return u.Store.EnsureAuthUser(context.Background(), id)
}
