terraform {
  required_version = ">= 1.11"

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
