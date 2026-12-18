# Shared workspace: things that exist once, not per environment.
#   - the Vercel project (one project serves staging previews and production)
#   - the staging branch and the branch rules for main and staging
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

# ---------------------------------------------------------------------------
# GitHub branches and rules
# ---------------------------------------------------------------------------

resource "github_branch" "staging" {
  repository    = local.github_repository
  branch        = "staging"
  source_branch = "main"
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
