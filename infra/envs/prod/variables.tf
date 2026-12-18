# Both values come from HCP Terraform variable sets (sensitive), never from
# files in this repo. See infra/README.md.

variable "vercel_api_token" {
  description = "Vercel API token for team PixelPatches."
  type        = string
  sensitive   = true
}

variable "github_token" {
  description = "Fine-grained GitHub token for pixelpatches/elevate-beta (see infra/README.md for its permissions)."
  type        = string
  sensitive   = true
}
