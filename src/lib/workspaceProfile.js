import { supabase } from "./supabase";
import { isBusinessType } from "./personas";
import { safeBusinessUrl } from "./businessLinks";

const PROFILE_STORAGE_KEY = "ivote_workspace_profile";

export const WORKSPACE_ROLES = ["owner", "editor", "viewer"];

export const ROLE_PERMISSIONS = {
  owner: {
    canManageWorkspace: true,
    canEditPolls: true,
    canDeletePolls: true,
    canDuplicatePolls: true,
    canReuseQr: true,
    canExportResults: true,
    canClosePolls: true,
    canSeeAllData: true
  },
  editor: {
    canManageWorkspace: true,
    canEditPolls: true,
    canDeletePolls: false,
    canDuplicatePolls: true,
    canReuseQr: true,
    canExportResults: true,
    canClosePolls: true,
    canSeeAllData: true
  },
  viewer: {
    canManageWorkspace: false,
    canEditPolls: false,
    canDeletePolls: false,
    canDuplicatePolls: false,
    canReuseQr: false,
    canExportResults: false,
    canClosePolls: false,
    canSeeAllData: true
  }
};

function readAllProfiles() {
  try {
    const raw = localStorage.getItem(PROFILE_STORAGE_KEY);
    return raw ? JSON.parse(raw) : {};
  } catch (error) {
    console.error(error);
    return {};
  }
}

function writeAllProfiles(value) {
  localStorage.setItem(PROFILE_STORAGE_KEY, JSON.stringify(value));
}

export function readWorkspaceProfile(userId) {
  const profiles = readAllProfiles();
  const profile = profiles[String(userId)] ?? {};

  return {
    companyName: profile.companyName || "Godwit",
    logoUrl: profile.logoUrl || "",
    primaryColor: profile.primaryColor || "#2563eb",
    accentColor: profile.accentColor || "#0f172a",
    role: profile.role || "owner"
  };
}

export async function loadWorkspaceProfile() {
  const { data: workspaceId, error: workspaceError } = await supabase.rpc("ensure_my_workspace");
  if (workspaceError || !workspaceId) {
    throw new Error(`Unable to open workspace: ${workspaceError?.message || "No workspace found."}`);
  }

  const baseColumns = "id, name, logo_url, primary_color, accent_color, webhook_url, vote_retention_days";
  let optionalColumns = ["review_platforms", "business_type", "business_description"];
  let workspace;
  let error;
  for (let attempt = 0; attempt < 4; attempt += 1) {
    ({ data: workspace, error } = await supabase
      .from("workspaces")
      .select([baseColumns, ...optionalColumns].join(", "))
      .eq("id", workspaceId)
      .single());
    if (!error) break;
    if (!["42703", "PGRST204"].includes(error.code)) break;
    const missingColumn = optionalColumns.find((column) => error.message?.includes(column));
    optionalColumns = missingColumn
      ? optionalColumns.filter((column) => column !== missingColumn)
      : [];
  }

  if (error || !workspace) {
    throw new Error(`Unable to load workspace: ${error?.message || "No workspace found."}`);
  }

  const { data: { user } } = await supabase.auth.getUser();
  const role = await getCurrentUserRole(user?.id);
  const plan = await loadWorkspacePlan(workspaceId);
  const trial = await loadWorkspaceTrial(workspaceId);
  return {
    id: workspace.id,
    companyName: workspace.name || "Godwit",
    logoUrl: workspace.logo_url || "",
    primaryColor: workspace.primary_color || "#2563eb",
    accentColor: workspace.accent_color || "#0f172a",
    webhookUrl: workspace.webhook_url || "",
    voteRetentionDays: workspace.vote_retention_days || "",
    reviewPlatforms: Array.isArray(workspace.review_platforms) ? workspace.review_platforms : [],
    businessType: workspace.business_type || "",
    businessDescription: workspace.business_description || "",
    role,
    plan,
    trial
  };
}

// Reads the workspace's billing plan ("free", "starter", or "growth"). Falls back to "free"
// on any error so an entitlement lookup never blocks the rest of the dashboard from loading.
export async function loadWorkspacePlan(workspaceId) {
  if (!workspaceId) return "free";
  const { data, error } = await supabase.rpc("workspace_plan", { target_workspace_id: workspaceId });
  if (error) {
    console.error("Unable to load workspace plan", error);
    return "free";
  }
  return data || "free";
}

export async function loadWorkspaceTrial(workspaceId) {
  if (!workspaceId) return null;
  const { data, error } = await supabase.rpc("workspace_trial_status", { target_workspace_id: workspaceId });
  if (error) {
    console.error("Unable to load workspace trial status", error);
    return { state: "unavailable", error: error.message };
  }
  return data || null;
}

export async function saveWorkspaceBusinessType(workspaceId, businessType, businessDescription = "", companyName) {
  if (!workspaceId) throw new Error("A workspace is required.");
  if (!isBusinessType(businessType)) throw new Error("Choose a valid business type.");
  const description = String(businessDescription || "").trim();
  if (description.length > 500) throw new Error("Business description must be 500 characters or fewer.");
  if (businessType === "other" && !description) throw new Error("Describe your business or organization.");
  const name = companyName === undefined ? undefined : String(companyName || "").trim();
  if (name !== undefined && !name) throw new Error("Enter your business name.");
  if (name?.length > 120) throw new Error("Business name must be 120 characters or fewer.");

  const { error } = await supabase
    .from("workspaces")
    .update({
      ...(name === undefined ? {} : { name }),
      business_type: businessType,
      business_description: description || null
    })
    .eq("id", workspaceId);
  if (error && (error.code === "42703" || error.message?.includes("business_type") || error.message?.includes("business_description"))) {
    throw new Error("Business type settings are unavailable until the workspace business profile migration is applied.");
  }
  if (error) throw new Error(`Unable to save business type: ${error.message}`);

  const profiles = readAllProfiles();
  const key = String(workspaceId);
  profiles[key] = {
    ...(profiles[key] ?? {}),
    ...(name === undefined ? {} : { companyName: name }),
    businessType,
    businessDescription: description
  };
  writeAllProfiles(profiles);
  return { ...(name === undefined ? {} : { companyName: name }), businessType, businessDescription: description };
}

export async function saveWorkspaceBranding(workspaceId, branding) {
  if (!workspaceId) throw new Error("A workspace is required.");
  const rawLogo = String(branding.logoUrl || "").trim();
  const logoUrl = rawLogo ? safeBusinessUrl(rawLogo) : null;
  if (rawLogo && !logoUrl) throw new Error("Enter a public HTTPS logo URL.");
  if (!/^#[\da-f]{6}$/i.test(branding.primaryColor) || !/^#[\da-f]{6}$/i.test(branding.accentColor)) {
    throw new Error("Choose valid branding colors.");
  }
  const { data, error } = await supabase.from("workspaces").update({
    logo_url: logoUrl,
    primary_color: branding.primaryColor,
    accent_color: branding.accentColor
  }).eq("id", workspaceId).select("id").maybeSingle();
  if (error) throw new Error(`Unable to save branding: ${error.message}`);
  if (!data) throw new Error("Unable to save branding: workspace update not permitted.");
  return { logoUrl: logoUrl || "", primaryColor: branding.primaryColor, accentColor: branding.accentColor };
}

export async function saveWorkspaceProfile(workspaceId, patch = {}) {
  if (!workspaceId) throw new Error("A workspace is required.");
  if (patch.businessType !== undefined && patch.businessType && !isBusinessType(patch.businessType)) {
    throw new Error("Choose a valid business type.");
  }
  const profiles = readAllProfiles();
  const key = String(workspaceId);
  const current = profiles[key] ?? {};
  const next = {
    ...current,
    ...patch,
    companyName: patch.companyName ?? current.companyName ?? "Godwit",
    primaryColor: patch.primaryColor ?? current.primaryColor ?? "#2563eb",
    accentColor: patch.accentColor ?? current.accentColor ?? "#0f172a",
    role: patch.role ?? current.role ?? "owner"
  };

  const { reviewPlatforms, ...workspacePatch } = {
    name: next.companyName,
    logo_url: next.logoUrl || null,
    primary_color: next.primaryColor,
    accent_color: next.accentColor,
    webhook_url: patch.webhookUrl?.trim() || null,
    vote_retention_days: patch.voteRetentionDays ? Number(patch.voteRetentionDays) : null,
    ...(!patch.businessType ? {} : { business_type: patch.businessType }),
    reviewPlatforms: Array.isArray(patch.reviewPlatforms)
      ? patch.reviewPlatforms
        .filter((platform) => platform?.name?.trim() && platform?.url?.trim())
        .map((platform) => ({ name: platform.name.trim(), url: platform.url.trim() }))
      : []
  };

  const { error } = await supabase
    .from("workspaces")
    .update(workspacePatch)
    .eq("id", workspaceId);

  if (error) throw new Error(`Unable to save workspace settings: ${error.message}`);

  if (patch.reviewPlatforms !== undefined) {
    const { error: reviewPlatformsError } = await supabase
      .from("workspaces")
      .update({ review_platforms: reviewPlatforms })
      .eq("id", workspaceId);
    if (reviewPlatformsError && (reviewPlatformsError.code === "42703" || reviewPlatformsError.message?.includes("review_platforms"))) {
      throw new Error("Workspace settings saved, but review sites are unavailable until the review-platforms database migration is applied.");
    }
    if (reviewPlatformsError) throw new Error(`Unable to save review sites: ${reviewPlatformsError.message}`);
  }

  // Cache only after every database update succeeds so a failed save cannot
  // make a later local read appear newer than the workspace record.
  profiles[key] = next;
  writeAllProfiles(profiles);

  return next;
}

export function canManageWorkspace(role) {
  return role === "owner" || role === "editor";
}

export function getPermissionSet(role) {
  return ROLE_PERMISSIONS[role] ?? ROLE_PERMISSIONS.owner;
}

export async function readWorkspaceMembers(workspaceId) {
  const { data, error } = await supabase
    .from("workspace_members")
    .select("id, user_id, name, email, role, created_at, updated_at")
    .eq("workspace_id", workspaceId)
    .order("created_at", { ascending: false });

  if (error) {
    throw new Error(`Unable to load workspace members: ${error.message}`);
  }

  return (data ?? []).map((member) => ({
    ...member,
    role: WORKSPACE_ROLES.includes(member.role) ? member.role : "viewer"
  }));
}

export async function getCurrentUserRole(userId) {
  if (!userId) return "viewer";

  const { data: ownMembership, error: ownMembershipError } = await supabase
    .from("workspace_members")
    .select("role")
    .eq("user_id", userId)
    .limit(1)
    .maybeSingle();

  if (ownMembershipError) {
    throw new Error(`Unable to load your workspace role: ${ownMembershipError.message}`);
  }

  if (ownMembership?.role && WORKSPACE_ROLES.includes(ownMembership.role)) {
    return ownMembership.role;
  }

  const { count, error: countError } = await supabase
    .from("workspace_members")
    .select("id", { count: "exact", head: true });

  if (countError) {
    throw new Error(`Unable to verify workspace membership: ${countError.message}`);
  }

  if (count === 0) {
    const { error: bootstrapError } = await supabase.from("workspace_members").insert({
      user_id: userId,
      name: "Workspace Owner",
      email: "",
      role: "owner"
    });

    if (bootstrapError) {
      throw new Error(`Unable to create initial workspace owner: ${bootstrapError.message}`);
    }

    return "owner";
  }

  return "viewer";
}

export async function saveWorkspaceMember(workspaceId, member) {
  const normalized = {
    name: member.name || "Team member",
    email: member.email || "",
    role: WORKSPACE_ROLES.includes(member.role) ? member.role : "viewer",
    user_id: member.user_id ?? null,
    workspace_id: workspaceId
  };

  if (member.id) {
    const { error } = await supabase
      .from("workspace_members")
      .update(normalized)
      .eq("id", member.id);

    if (error) {
      throw new Error(`Unable to update workspace member: ${error.message}`);
    }
  } else {
    const { error } = await supabase.from("workspace_members").insert(normalized);

    if (error) {
      throw new Error(`Unable to create workspace member: ${error.message}`);
    }
  }

  return readWorkspaceMembers(workspaceId);
}

export async function removeWorkspaceMember(workspaceId, memberId) {
  const { error } = await supabase.from("workspace_members").delete().eq("id", memberId);
  if (error) {
    throw new Error(`Unable to remove workspace member: ${error.message}`);
  }
  return readWorkspaceMembers(workspaceId);
}

export async function inviteWorkspaceMember(workspaceId, { email, name, role }) {
  const { data: { session } } = await supabase.auth.getSession();
  const token = session?.access_token;
  if (!token) throw new Error("Sign in again to send an invite.");

  const response = await fetch("/api/invite-team-member", {
    method: "POST",
    headers: { "Content-Type": "application/json", Authorization: `Bearer ${token}` },
    body: JSON.stringify({ workspaceId, email, name, role })
  });

  const result = await response.json().catch(() => ({}));
  if (!response.ok) {
    throw new Error(result?.error || "Unable to send invite.");
  }

  return result;
}
