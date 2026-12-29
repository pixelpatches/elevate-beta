# One Elevate environment (staging or prod):
#   1. a Supabase project (Postgres + Auth + Realtime)
#   2. that environment's variables on the shared Vercel project
#   3. a GitHub Actions environment holding the secrets the Deploy workflow needs
#
# Rule of thumb (ADR 0008): Terraform creates the places. The schema comes from
# supabase/migrations and the app from Vercel's Git builds.

locals {
  project_name = "elevate-${var.name}"
}

# ---------------------------------------------------------------------------
# 1. Supabase
# ---------------------------------------------------------------------------

# The database password is generated here and never typed by a person. It
# lives in Terraform state, which is why state is in HCP Terraform and not in
# the repo.
resource "random_password" "db" {
  length  = 40
  special = false # keeps it safe inside connection URLs
}

resource "supabase_project" "this" {
  organization_id   = var.supabase_organization_id
  name              = local.project_name
  region            = var.supabase_region
  database_password = random_password.db.result

  # nano is the Free plan size. Pinning it means Terraform can never create a
  # paid instance by accident.
  instance_size = "nano"

  lifecycle {
    # Deleting a project deletes its data. Remove this line on purpose if you
    # ever really mean to destroy an environment.
    prevent_destroy = true

    # The password is only sent at creation. Rotating it is a separate,
    # deliberate change.
    ignore_changes = [database_password]
  }
}

# Sign-in rules (Phase 3). One shared household login, made once by hand;
# nobody can sign up from the app. A reset link works once, for one hour,
# and returns to this environment's app at /new-password. Passwords need 8+
# characters (the New password screen says so).
resource "supabase_settings" "this" {
  project_ref = supabase_project.this.id

  auth = jsonencode({
    site_url            = var.site_url
    uri_allow_list      = join(",", concat(["${var.site_url}/**"], var.auth_redirect_urls))
    disable_signup      = true
    mailer_otp_exp      = 3600
    password_min_length = 8
  })
}

data "supabase_pooler" "this" {
  project_ref = supabase_project.this.id
}

data "supabase_apikeys" "this" {
  project_ref = supabase_project.this.id
}

locals {
  supabase_url = "https://${supabase_project.this.id}.supabase.co"

  # Supabase returns pooler URLs with a "[YOUR-PASSWORD]" placeholder.
  # transaction mode (port 6543): for the Go API on short-lived Vercel functions.
  # session mode (port 5432): for migrations, which need session features.
  pooler_transaction_template = data.supabase_pooler.this.url["transaction"]
  pooler_session_template = try(
    data.supabase_pooler.this.url["session"],
    replace(local.pooler_transaction_template, ":6543/", ":5432/"),
  )

  database_url_transaction = replace(local.pooler_transaction_template, "[YOUR-PASSWORD]", random_password.db.result)
  database_url_session     = replace(local.pooler_session_template, "[YOUR-PASSWORD]", random_password.db.result)

  # Prefer the new publishable key; fall back to the legacy anon key.
  publishable_key = coalesce(data.supabase_apikeys.this.publishable_key, data.supabase_apikeys.this.anon_key)
}

# ---------------------------------------------------------------------------
# 2. Vercel environment variables
# ---------------------------------------------------------------------------

data "vercel_project" "app" {
  name    = var.vercel_project_name
  team_id = var.vercel_team_id
}

resource "vercel_project_environment_variables" "this" {
  project_id = data.vercel_project.app.id
  team_id    = var.vercel_team_id

  variables = [
    # Read by the browser bundle at build time. Both are public by design;
    # RLS is what protects the data.
    {
      key       = "VITE_SUPABASE_URL"
      value     = local.supabase_url
      target    = [var.vercel_target]
      sensitive = false
      comment   = "Managed by Terraform (${local.project_name})"
    },
    {
      key       = "VITE_SUPABASE_PUBLISHABLE_KEY"
      value     = local.publishable_key
      target    = [var.vercel_target]
      sensitive = false
      comment   = "Managed by Terraform (${local.project_name})"
    },
    # Read by the Go API at runtime.
    {
      key       = "APP_ENV"
      value     = var.name
      target    = [var.vercel_target]
      sensitive = false
      comment   = "Managed by Terraform"
    },
    {
      key       = "SUPABASE_URL"
      value     = local.supabase_url
      target    = [var.vercel_target]
      sensitive = false
      comment   = "Managed by Terraform (${local.project_name}); Go uses it to fetch JWT signing keys"
    },
    {
      key       = "DATABASE_URL"
      value     = local.database_url_transaction
      target    = [var.vercel_target]
      sensitive = true
      comment   = "Managed by Terraform (${local.project_name}); transaction pooler"
    },
  ]
}

# ---------------------------------------------------------------------------
# 3. GitHub Actions environment
# ---------------------------------------------------------------------------
# Like a CodePipeline stage with a manual approval action in front of it: any
# workflow job that says `environment: <name>` waits here until a required
# reviewer approves it in the Actions tab.

resource "github_repository_environment" "this" {
  repository  = var.github_repository
  environment = var.github_environment

  # Valmé is the only reviewer and also the one who merges, so self-review
  # must be allowed or the gate could never open.
  prevent_self_review = false
  can_admins_bypass   = false

  dynamic "reviewers" {
    for_each = length(var.required_reviewer_ids) > 0 ? [1] : []
    content {
      users = var.required_reviewer_ids
    }
  }

  deployment_branch_policy {
    protected_branches     = false
    custom_branch_policies = true
  }
}

resource "github_repository_environment_deployment_policy" "branch" {
  repository     = var.github_repository
  environment    = github_repository_environment.this.environment
  branch_pattern = var.deploy_branch
}

resource "github_actions_environment_secret" "database_url" {
  repository  = var.github_repository
  environment = github_repository_environment.this.environment
  secret_name = "SUPABASE_DB_URL"
  value       = local.database_url_session
}

resource "github_actions_environment_secret" "vercel_token" {
  count = var.vercel_api_token == "" ? 0 : 1

  repository  = var.github_repository
  environment = github_repository_environment.this.environment
  secret_name = "VERCEL_TOKEN"
  value       = var.vercel_api_token
}

resource "github_actions_environment_variable" "project_ref" {
  repository    = var.github_repository
  environment   = github_repository_environment.this.environment
  variable_name = "SUPABASE_PROJECT_REF"
  value         = supabase_project.this.id
}

resource "github_actions_environment_variable" "vercel_project_id" {
  repository    = var.github_repository
  environment   = github_repository_environment.this.environment
  variable_name = "VERCEL_PROJECT_ID"
  value         = data.vercel_project.app.id
}

resource "github_actions_environment_variable" "vercel_team_id" {
  repository    = var.github_repository
  environment   = github_repository_environment.this.environment
  variable_name = "VERCEL_TEAM_ID"
  value         = var.vercel_team_id
}
