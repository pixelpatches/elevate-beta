output "supabase_project_ref" {
  description = "Supabase project ref (the subdomain in the project URL)."
  value       = supabase_project.this.id
}

output "supabase_url" {
  description = "Supabase API URL for this environment."
  value       = local.supabase_url
}

output "github_environment" {
  description = "GitHub Actions environment that deploys this environment."
  value       = github_repository_environment.this.environment
}
