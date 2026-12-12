package db

import (
	"context"
	"database/sql"
	"fmt"
	"io/fs"
	"os"
	"path/filepath"
	"sort"
)

type MigrationLoader interface {
	List(ctx context.Context) ([]Migration, error)
}

type Migration struct {
	// Migrations are applied in lexicographic order of Name.
	Name    string
	Content string
}

type DirectoryLoader struct {
	Dir string
}

func (l DirectoryLoader) List(ctx context.Context) ([]Migration, error) {
	entries, err := os.ReadDir(l.Dir)
	if err != nil {
		return nil, fmt.Errorf("db: read migrations dir: %w", err)
	}

	var migrations []Migration
	for _, entry := range entries {
		select {
		case <-ctx.Done():
			return nil, ctx.Err()
		default:
		}

		if entry.IsDir() || filepath.Ext(entry.Name()) != ".sql" {
			continue
		}

		path := filepath.Join(l.Dir, entry.Name())
		data, err := os.ReadFile(path)
		if err != nil {
			return nil, fmt.Errorf("db: read migration %s: %w", entry.Name(), err)
		}

		migrations = append(migrations, Migration{
			Name:    entry.Name(),
			Content: string(data),
		})
	}

	sort.Slice(migrations, func(i, j int) bool {
		return migrations[i].Name < migrations[j].Name
	})

	return migrations, nil
}

// ApplyMigrations runs every migration in one transaction and records none of them.
func ApplyMigrations(ctx context.Context, conn *sql.DB, loader MigrationLoader) error {
	migrations, err := loader.List(ctx)
	if err != nil {
		return err
	}

	tx, err := conn.BeginTx(ctx, nil)
	if err != nil {
		return fmt.Errorf("db: begin tx: %w", err)
	}

	for _, m := range migrations {
		if _, err := tx.ExecContext(ctx, m.Content); err != nil {
			_ = tx.Rollback()
			return fmt.Errorf("db: apply migration %s: %w", m.Name, err)
		}
	}

	if err := tx.Commit(); err != nil {
		return fmt.Errorf("db: commit migrations: %w", err)
	}

	return nil
}

func MustApplyMigrations(ctx context.Context, conn *sql.DB, loader MigrationLoader) {
	if err := ApplyMigrations(ctx, conn, loader); err != nil {
		panic(err)
	}
}

type StaticLoader struct {
	FS   fs.FS
	Root string
}

func (l StaticLoader) List(ctx context.Context) ([]Migration, error) {
	var migrations []Migration

	err := fs.WalkDir(l.FS, l.Root, func(path string, d fs.DirEntry, err error) error {
		if err != nil {
			return err
		}

		select {
		case <-ctx.Done():
			return ctx.Err()
		default:
		}

		if d.IsDir() || filepath.Ext(d.Name()) != ".sql" {
			return nil
		}

		data, readErr := fs.ReadFile(l.FS, path)
		if readErr != nil {
			return fmt.Errorf("db: read embedded migration %s: %w", path, readErr)
		}

		migrations = append(migrations, Migration{
			Name:    filepath.Base(path),
			Content: string(data),
		})
		return nil
	})

	if err != nil {
		return nil, err
	}

	sort.Slice(migrations, func(i, j int) bool { return migrations[i].Name < migrations[j].Name })
	return migrations, nil
}
