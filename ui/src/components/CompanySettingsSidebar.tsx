import { useQuery } from "@tanstack/react-query";
import {
  ArrowLeft,
  Cpu,
  Download,
  FlaskConical,
  KeyRound,
  Link2,
  MonitorCog,
  Puzzle,
  Shield,
  SlidersHorizontal,
  Upload,
  UserRoundPen,
  Users,
  UsersRound,
} from "lucide-react";
import type { PluginRecord } from "@paperclipai/shared";
import { NavLink } from "@/lib/router";
import { INSTANCE_SETTINGS_PATH_PREFIX } from "@/lib/instance-settings";
import { SIDEBAR_SCROLL_RESET_STATE } from "@/lib/navigation-scroll";
import { useCompany } from "@/context/CompanyContext";
import { useHiddenSettings } from "@/hooks/useHiddenSettings";
import { useTeamsEnabled } from "@/hooks/useTeamsEnabled";
import { usePluginSlots } from "@/plugins/slots";
import {
  companySettingsJoinsBadgeQueryOptions,
  companySettingsPluginsQueryOptions,
} from "./company-settings-sidebar-queries";
import { SidebarNavItem } from "./SidebarNavItem";
import { ContextualSidebarFrame } from "./ContextualSidebarFrame";
import { primarySidebarStyles } from "./primary-sidebar-styles";
import { useTranslation } from "@/i18n";

/**
 * Sandbox-provider-only plugins (e.g. E2B, exe.dev, Modal) have no per-plugin
 * settings page, so a sidebar entry would lead nowhere useful. Filter them out
 * here. Plugins that mix a sandbox provider with other contributions still
 * appear.
 */
function isSandboxProviderOnly(plugin: PluginRecord): boolean {
  const drivers = plugin.manifestJson.environmentDrivers ?? [];
  if (drivers.length === 0) return false;
  return drivers.every((d) => d.kind === "sandbox_provider");
}

export function CompanySettingsSidebar() {
  const { selectedCompanyId } = useCompany();
  const { t } = useTranslation();
  const { hidden: hiddenSettings } = useHiddenSettings();
  const { enabled: teamsEnabled } = useTeamsEnabled();
  const showPage = (pageKey: string) => !hiddenSettings.has(pageKey);
  const showPlugins = showPage("instance.plugins");
  const { slots: companySettingsPluginSlots } = usePluginSlots({
    slotTypes: ["companySettingsPage"],
    companyId: selectedCompanyId,
    enabled: !!selectedCompanyId,
  });
  const { data: badges } = useQuery(companySettingsJoinsBadgeQueryOptions(selectedCompanyId));
  const { data: plugins } = useQuery(companySettingsPluginsQueryOptions(showPlugins));
  const sidebarPlugins = (plugins ?? []).filter((plugin) => !isSandboxProviderOnly(plugin));

  return (
    <ContextualSidebarFrame
      surface="settings"
      title={t("common.settings", { defaultValue: "Settings" })}
      showHeader={false}
      className={primarySidebarStyles.surface}
    >
      <div
        data-slot="settings-sidebar-header"
        className="flex h-(--sz-60px) shrink-0 items-center px-3"
      >
        <div data-slot="settings-back-group" className={`${primarySidebarStyles.group} w-full`}>
          <SidebarNavItem to="/chats" label={t("settings.sidebar.backToApp", { defaultValue: "Back to app" })} icon={ArrowLeft} />
        </div>
      </div>
      <nav
        aria-label={t("common.settings", { defaultValue: "Settings" })}
        data-slot="contextual-sidebar-nav"
        className={primarySidebarStyles.nav}
      >
        <div data-slot="contextual-sidebar-group" className={primarySidebarStyles.group}>
          <SidebarNavItem to="/company/settings" label={t("settings.section.general", { defaultValue: "General" })} icon={SlidersHorizontal} end />
          {showPage("instance.profile") && (
            <SidebarNavItem
              to={`${INSTANCE_SETTINGS_PATH_PREFIX}/profile`}
              label={t("settings.profile.title", { defaultValue: "Profile" })}
              icon={UserRoundPen}
              end
            />
          )}
          {showPage("company.members") && (
            <SidebarNavItem
              to="/company/settings/members"
              label={t("settings.nav.members", { defaultValue: "Members" })}
              icon={Users}
              badge={badges?.joinRequests ?? 0}
              end
            />
          )}
          {teamsEnabled && (
            <SidebarNavItem
              to="/company/settings/teams"
              label="Teams"
              icon={UsersRound}
            />
          )}
          {companySettingsPluginSlots
            .filter((slot) => slot.routePath)
            .map((slot) => (
              <SidebarNavItem
                key={`${slot.pluginKey}:${slot.id}`}
                to={`/company/settings/${slot.routePath}`}
                label={slot.displayName}
                icon={Puzzle}
                end
              />
            ))}
          {showPage("company.secrets") && (
            <SidebarNavItem to="/company/settings/secrets" label={t("settings.nav.secrets", { defaultValue: "Secrets" })} icon={KeyRound} end />
          )}
          {showPage("instance.environments") && (
            <SidebarNavItem
              to={`${INSTANCE_SETTINGS_PATH_PREFIX}/environments`}
              label={t("settings.nav.environments", { defaultValue: "Environments" })}
              icon={MonitorCog}
              end
            />
          )}
          <SidebarNavItem to="/company/settings/connections" label={t("settings.nav.connections", { defaultValue: "Connections" })} icon={Link2} end />
          {showPage("instance.access") && (
            <SidebarNavItem
              to={`${INSTANCE_SETTINGS_PATH_PREFIX}/access`}
              label={t("settings.nav.access", { defaultValue: "Access" })}
              icon={Shield}
              end
            />
          )}
          {showPage("company.export") && (
            <SidebarNavItem to="/company/export" label={t("settings.nav.export", { defaultValue: "Export" })} icon={Download} />
          )}
          {showPage("company.import") && (
            <SidebarNavItem to="/company/import" label={t("settings.nav.import", { defaultValue: "Import" })} icon={Upload} end />
          )}
          {showPage("instance.experimental") && (
            <SidebarNavItem
              to={`${INSTANCE_SETTINGS_PATH_PREFIX}/experimental`}
              label={t("settings.nav.experimental", { defaultValue: "Experimental" })}
              icon={FlaskConical}
            />
          )}
          {showPlugins && (
            <SidebarNavItem
              to={`${INSTANCE_SETTINGS_PATH_PREFIX}/plugins`}
              label="System plugins"
              icon={Puzzle}
            />
          )}
          {showPlugins && sidebarPlugins.length > 0 ? (
            <div className="ml-4 mt-1 flex flex-col gap-0.5 border-l border-border/70 pl-3">
              {sidebarPlugins.map((plugin) => (
                <NavLink
                  key={plugin.id}
                  to={`${INSTANCE_SETTINGS_PATH_PREFIX}/plugins/${plugin.id}`}
                  state={SIDEBAR_SCROLL_RESET_STATE}
                  className={({ isActive }) =>
                    [
                      "rounded-md px-2 py-1.5 text-xs transition-colors",
                      isActive
                        ? "bg-accent text-foreground"
                        : "text-muted-foreground hover:bg-accent/50 hover:text-foreground",
                    ].join(" ")
                  }
                >
                  {plugin.manifestJson.displayName ?? plugin.packageName}
                </NavLink>
              ))}
            </div>
          ) : null}
          {showPage("instance.adapters") && (
            <SidebarNavItem
              to={`${INSTANCE_SETTINGS_PATH_PREFIX}/adapters`}
              label={t("settings.nav.adapters", { defaultValue: "Adapters" })}
              icon={Cpu}
            />
          )}
        </div>
      </nav>
    </ContextualSidebarFrame>
  );
}
