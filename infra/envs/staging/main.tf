# Staging: Vercel Preview (branch staging and every PR preview) + Supabase elevate-staging.

terraform {
  required_version = ">= 1.11"

  cloud {
    organization = "pixelpatches"
    workspaces {
      project = "Elevate"
      name    = "elevate-staging"
    }
  }

  required_providers {
    supabase = {
      source  = "supabase/supabase"
      version = "~> 1.12"
    }
    vercel = {
      source  = "vercel/vercel"
      version = "~> 5.33"
    }
    github = {
      source  = "integrations/github"
      version = "~> 6.13"
    }
    random = {
      source  = "hashicorp/random"
      version = "~> 3.9"
    }
  }
}

# Reads SUPABASE_ACCESS_TOKEN from the environment (HCP variable set "supabase").
provider "supabase" {}

provider "vercel" {
  api_token = var.vercel_api_token
  team      = "team_RNQtGytDyshYqevbJY0XVVNJ"
}

provider "github" {
  owner = "pixelpatches"
  token = var.github_token
}

module "environment" {
  source = "../../modules/environment"

  name = "staging"

  supabase_organization_id = "qgopllqzkyjjcecddgpx"
  supabase_region          = "us-east-1"

  vercel_team_id      = "team_RNQtGytDyshYqevbJY0XVVNJ"
  vercel_project_name = "elevate"
  # Where sign-in and reset links land. PR previews and local dev sign in against staging.
  site_url           = "https://elevate-git-staging-pixel-patches.vercel.app"
  auth_redirect_urls = ["https://elevate-git-*-pixel-patches.vercel.app/**", "http://localhost:5173/**"]

  vercel_target    = "preview"
  vercel_api_token = ""

  github_repository     = "elevate-beta"
  github_environment    = "staging"
  deploy_branch         = "staging"
  required_reviewer_ids = []
}
