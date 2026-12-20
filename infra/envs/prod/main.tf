# Prod: Vercel Production (branch main, promoted after approval) + Supabase elevate-prod.

terraform {
  required_version = ">= 1.11"

  cloud {
    organization = "pixelpatches"
    workspaces {
      project = "Elevate"
      name    = "elevate-prod"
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

  name = "prod"

  supabase_organization_id = "qgopllqzkyjjcecddgpx"
  supabase_region          = "us-east-1"

  vercel_team_id      = "team_RNQtGytDyshYqevbJY0XVVNJ"
  vercel_project_name = "elevate"
  # Where sign-in and reset links land.
  site_url           = "https://elevate-valme.vercel.app"
  auth_redirect_urls = []

  vercel_target    = "production"
  vercel_api_token = var.vercel_api_token

  github_repository     = "elevate-beta"
  github_environment    = "production"
  deploy_branch         = "main"
  required_reviewer_ids = [35785847] # lindavalme (Valmé)
}
