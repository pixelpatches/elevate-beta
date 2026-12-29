# Ticket labels for change requests found while testing (docs/testing.md).
# One type label per issue form in .github/ISSUE_TEMPLATE, plus a priority.
# They were created by hand on 2026-12-20 so tickets could be filed right
# away ("bug" is GitHub's default label); the imports adopt them into state
# on the next apply. Import blocks can be removed after that apply.

locals {
  ticket_labels = {
    bug = {
      name        = "bug"
      color       = "d73a4a" # lowercase, as GitHub stores its default label
      description = "Something is broken or behaves wrong"
    }
    copy = {
      name        = "copy"
      color       = "5ED99E"
      description = "Wording, labels or messages to change"
    }
    design = {
      name        = "design"
      color       = "F0ABFC"
      description = "Looks or feels off: spacing, color, motion, layout"
    }
    idea = {
      name        = "idea"
      color       = "6E7CFF"
      description = "Something new Elevate could do"
    }
    priority_high = {
      name        = "priority: high"
      color       = "D73A4A"
      description = "Blocks testing or gets money wrong. Fix first"
    }
    priority_medium = {
      name        = "priority: medium"
      color       = "FBCA04"
      description = "Annoying, but you can carry on"
    }
    priority_low = {
      name        = "priority: low"
      color       = "C5DEF5"
      description = "Small polish, whenever there's room"
    }
  }
}

import {
  for_each = local.ticket_labels
  to       = github_issue_label.ticket[each.key]
  id       = "${local.github_repository}:${each.value.name}"
}

resource "github_issue_label" "ticket" {
  for_each = local.ticket_labels

  repository  = local.github_repository
  name        = each.value.name
  color       = each.value.color
  description = each.value.description
}
