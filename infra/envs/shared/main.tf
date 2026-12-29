# Shared workspace: things that exist once, not per environment.
#   - the Vercel project (one project serves staging previews and production)
#   - the staging branch (also the default branch) and the branch rules
#   - the label that approves changes to protected files, and the ticket
#     labels (labels.tf)
#
# Apply this before envs/staging and envs/prod: they look the Vercel project up
# by name.

terraform {
  required_version = ">= 1.11"

  cloud {
    organization = "pixelpatches"
    workspaces {
      project = "Elevate"
      name    = "elevate-shared"
    }
  }

  required_providers {
    vercel = {
      source  = "vercel/vercel"
      version = "~> 5.33"
    }
    github = {
      source  = "integrations/github"
      version = "~> 6.13"
    }
  }
}

provider "vercel" {
  api_token = var.vercel_api_token
  team      = local.vercel_team_id
}

provider "github" {
  owner = local.github_owner
  token = var.github_token
}

locals {
  vercel_team_id    = "team_RNQtGytDyshYqevbJY0XVVNJ" # team "PixelPatches" (pixel-patches)
  github_owner      = "pixelpatches"
  github_repository = "elevate-beta"
}

# ---------------------------------------------------------------------------
# Vercel project
# ---------------------------------------------------------------------------
# Needs the Vercel GitHub app installed on the repo first, or linking fails.

resource "vercel_project" "app" {
  name    = "elevate"
  team_id = local.vercel_team_id

  # No framework here: vercel.json defines two services (web + api) and each
  # one names its own framework.

  git_repository = {
    type              = "github"
    repo              = "${local.github_owner}/${local.github_repository}"
    production_branch = "main"
  }

  # Staged production: a push to main builds a production deployment but does
  # NOT put it live. The Deploy workflow promotes it after the approval gate
  # and the prod migrations (ADR 0007).
  auto_assign_custom_domains = false

  # Run functions in Washington, D.C., next to Supabase us-east-1.
  resource_config = {
    function_default_regions = ["iad1"]
  }
}

# Design system site (Storybook, ADR 0009). Its own project so the app's
# build and domains stay separate. It follows `staging`, the branch where
# components land, so the site always shows what the app is about to use.
# Fake data only (the repo and this site are public).
resource "vercel_project" "ds" {
  name      = "elevate-ds"
  team_id   = local.vercel_team_id
  framework = null

  git_repository = {
    type              = "github"
    repo              = "${local.github_owner}/${local.github_repository}"
    production_branch = "staging"
  }

  root_directory   = "web"
  install_command  = "npm ci"
  build_command    = "npm run build-storybook"
  output_directory = "storybook-static"

  # Skip the build when nothing under web/ changed (exit 0 = skip).
  ignore_command = "git diff --quiet HEAD^ HEAD -- ."
}

# ---------------------------------------------------------------------------
# GitHub branches and rules
# ---------------------------------------------------------------------------

resource "github_branch" "staging" {
  repository    = local.github_repository
  branch        = "staging"
  source_branch = "main"
}

# New pull requests open against staging by default. Everything merges into
# staging first; only the staging -> main promotion PR targets main (Valmé's
# standing rule, 2026-12-19). Vercel's production branch stays "main" above.
resource "github_branch_default" "staging" {
  repository = local.github_repository
  branch     = github_branch.staging.branch
}

# Adding this label to a PR approves changes to the files listed in
# .github/protected-paths.txt (the "Protected files" CI job checks for it).
# The label was created by hand on 2026-12-20 so the first guardrails PR could
# use it; this import adopts it into state on the next apply.
import {
  to = github_issue_label.protected_approved
  id = "elevate-beta:protected-approved"
}

resource "github_issue_label" "protected_approved" {
  repository  = local.github_repository
  name        = "protected-approved"
  color       = "6E7CFF"
  description = "Valmé approved changes to protected files (PWA, build config, guardrails)"
}

# Both long-lived branches only change through a pull request with green CI.
# Repository admins can bypass in an emergency.
resource "github_repository_ruleset" "protected_branches" {
  name        = "main and staging"
  repository  = local.github_repository
  target      = "branch"
  enforcement = "active"

  conditions {
    ref_name {
      include = ["refs/heads/main", "refs/heads/staging"]
      exclude = []
    }
  }

  bypass_actors {
    actor_id    = 5 # built-in "admin" repository role
    actor_type  = "RepositoryRole"
    bypass_mode = "always"
  }

  rules {
    deletion         = true
    non_fast_forward = true

    pull_request {
      required_approving_review_count = 0
    }

    required_status_checks {
      required_check {
        context = "CI passed" # the summary job in .github/workflows/ci.yml
      }
    }
  }

  depends_on = [github_branch.staging]
}
