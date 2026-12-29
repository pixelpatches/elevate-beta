variable "name" {
  description = "Short environment name, used in resource names: staging or prod."
  type        = string

  validation {
    condition     = contains(["staging", "prod"], var.name)
    error_message = "name must be staging or prod."
  }
}

# --- Supabase ---------------------------------------------------------------

variable "supabase_organization_id" {
  description = "Supabase organization slug that owns the project."
  type        = string
}

variable "supabase_region" {
  description = "Supabase region. Keep it next to the Vercel function region."
  type        = string
}

# --- Vercel -----------------------------------------------------------------

variable "vercel_team_id" {
  description = "Vercel team that owns the project."
  type        = string
}

variable "vercel_project_name" {
  description = "Name of the Vercel project created by the shared workspace."
  type        = string
}

variable "vercel_target" {
  description = "Vercel environment that gets this environment's variables: preview (staging and PR previews) or production."
  type        = string

  validation {
    condition     = contains(["preview", "production"], var.vercel_target)
    error_message = "vercel_target must be preview or production."
  }
}

variable "vercel_api_token" {
  description = "Vercel token, copied into the GitHub environment so the Deploy workflow can promote builds. Empty string skips it."
  type        = string
  sensitive   = true
  default     = ""
}

# --- GitHub -----------------------------------------------------------------

variable "github_repository" {
  description = "Repository name (without owner)."
  type        = string
}

variable "github_environment" {
  description = "GitHub Actions environment name used by the Deploy workflow."
  type        = string
}

variable "deploy_branch" {
  description = "Only this branch may deploy to the GitHub environment."
  type        = string
}

variable "required_reviewer_ids" {
  description = "GitHub user ids that must approve a deploy job. Empty means no approval gate."
  type        = list(number)
  default     = []
}

variable "site_url" {
  description = "The app's main address for this environment. Supabase Auth uses it as the default link target in emails."
  type        = string
}

variable "auth_redirect_urls" {
  description = "Other addresses a sign-in or reset link may return to (globs allowed, e.g. PR previews)."
  type        = list(string)
  default     = []
}
