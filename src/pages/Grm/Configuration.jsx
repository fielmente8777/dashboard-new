import { ExternalLink, Lock, Wifi } from "lucide-react";
import { useEffect, useMemo, useState } from "react";
import { useSelector } from "react-redux";
import Badge from "../../components/ui/Badge";
import Button from "../../components/ui/Button";
import { Field, Input } from "../../components/ui/Field";
import Icon from "../../components/ui/Icon";
import PageShell from "../../components/ui/PageShell";
import SaveBar from "../../components/ui/SaveBar";
import SettingsCard from "../../components/ui/SettingsCard";
import { ErrorState, Skeleton } from "../../components/ui/States";
import Switch from "../../components/ui/Switch";
import { GRM_SITE_URL } from "../../config/env";
import { useConfirm } from "../../context/ConfirmContext";
import { useApiAction } from "../../hooks/useApiAction";
import { getApiErrorMessage } from "../../redux/api/baseApi";
import { useGetGrmSetupQuery, useSaveGrmSetupMutation } from "../../redux/api/grmApi";
import { selectHid } from "../../redux/slice/UserSlice";
import { useTenant } from "../../hooks/useTenant";

// the switches and Wi-Fi as edited: { services: { key: on }, wifi: { name, password } }
const formOf = (setup) => ({
  services: Object.fromEntries(setup.services.map((s) => [s.key, s.on])),
  wifi: { name: setup.wifi.name, password: setup.wifi.password },
});

// Front office → Guest services: which services the guest request site (grm.eazotel.com, opened
// from the room QR) offers, and the Wi-Fi details it shows. Guests only see what is switched on.
// Saved on gian-new (/api/v1/grm/setup).
const Configuration = () => {
  const hid = useSelector(selectHid);
  const { ndid } = useTenant();
  const { confirm } = useConfirm();
  const run = useApiAction();
  const setup = useGetGrmSetupQuery(hid, { skip: !hid, refetchOnMountOrArgChange: true });
  const [save, { isLoading: isSaving }] = useSaveGrmSetupMutation();
  const [form, setForm] = useState(null);

  useEffect(() => {
    setForm(setup.data ? formOf(setup.data) : null);
  }, [setup.data]);

  const saved = useMemo(() => (setup.data ? formOf(setup.data) : null), [setup.data]);
  const changedServices = useMemo(() => {
    if (!form || !saved) return {};
    return Object.fromEntries(Object.entries(form.services).filter(([key, on]) => saved.services[key] !== on));
  }, [form, saved]);
  const wifiChanged = Boolean(form && saved) && (form.wifi.name.trim() !== saved.wifi.name || form.wifi.password.trim() !== saved.wifi.password);
  const hasChanges = Object.keys(changedServices).length > 0 || wifiChanged;
  const onCount = form ? Object.values(form.services).filter(Boolean).length : 0;

  const toggle = (key, on) => setForm((f) => ({ ...f, services: { ...f.services, [key]: on } }));
  const setWifi = (field, value) => setForm((f) => ({ ...f, wifi: { ...f.wifi, [field]: value } }));
  const setGroup = (group, on) =>
    setForm((f) => ({
      ...f,
      services: {
        ...f.services,
        ...Object.fromEntries(setup.data.services.filter((s) => s.group === group && !s.fixed).map((s) => [s.key, on])),
      },
    }));

  const onSave = () =>
    run(
      save({
        hid,
        ...(Object.keys(changedServices).length > 0 && { services: changedServices }),
        ...(wifiChanged && { wifi: { name: form.wifi.name.trim(), password: form.wifi.password.trim() } }),
      }),
      { success: "Guest services saved. The guest site shows them now.", error: "Could not save the guest services." },
    );
  const onDiscard = async () => {
    if (await confirm("Throw away the changes you made?", { title: "Discard changes?", confirmText: "Discard" })) {
      setForm(formOf(setup.data));
    }
  };

  if (setup.isError) {
    return (
      <PageShell title="Guest services">
        <ErrorState message={getApiErrorMessage(setup.error, "Could not load the guest services.")} onRetry={setup.refetch} />
      </PageShell>
    );
  }

  const siteLink = ndid && hid ? `${GRM_SITE_URL}/home/?id=${ndid}&hid=${hid}` : null;

  return (
    <PageShell
      title="Guest services"
      description="Choose what guests can ask for on your guest request page (the room QR code). Guests only see the services switched on here."
      actions={
        siteLink && (
          <Button variant="secondary" icon={ExternalLink} onClick={() => window.open(siteLink, "_blank", "noopener")}>
            Open guest site
          </Button>
        )
      }
    >
      {!form ? (
        <Skeleton className="h-96" />
      ) : (
        <div className="space-y-5">
          <p className="text-sm text-app-text-muted">
            <span className="font-medium text-app-text">{onCount}</span> of {setup.data.services.length} services on
            {setup.data.updatedAt &&
              ` · last changed ${new Date(setup.data.updatedAt).toLocaleString("en-IN", { dateStyle: "medium", timeStyle: "short" })}`}
          </p>

          <div className="grid items-start gap-5 lg:grid-cols-2">
            {setup.data.groups.map((group) => {
              const services = setup.data.services.filter((s) => s.group === group.key);
              const switchable = services.filter((s) => !s.fixed);
              const allOn = switchable.every((s) => form.services[s.key]);
              return (
                <SettingsCard
                  key={group.key}
                  title={group.label}
                  actions={
                    switchable.length > 1 && (
                      <Button size="sm" variant="ghost" onClick={() => setGroup(group.key, !allOn)}>
                        {allOn ? "Turn all off" : "Turn all on"}
                      </Button>
                    )
                  }
                >
                  <ul className="divide-y divide-app-border!">
                    {services.map((service) => (
                      <li key={service.key} className="flex items-center justify-between gap-3 py-2.5 first:pt-0 last:pb-0">
                        <span className="flex min-w-0 items-center gap-2 text-sm text-app-text">
                          {service.label}
                          {service.fixed && (
                            <Badge tone="gray">
                              <Icon icon={Lock} size="xs" className="mr-1 inline" />
                              Always on
                            </Badge>
                          )}
                        </span>
                        <Switch
                          checked={Boolean(form.services[service.key])}
                          disabled={service.fixed}
                          onChange={(on) => toggle(service.key, on)}
                          label={service.label}
                        />
                      </li>
                    ))}
                  </ul>
                </SettingsCard>
              );
            })}

            <SettingsCard
              icon={Wifi}
              title="Wi-Fi details"
              description={
                form.services.wifi
                  ? "Shown to guests after they log in, when they tap Wi-Fi."
                  : "Wi-Fi is switched off above, so guests don't see these."
              }
            >
              <div className="grid gap-4 sm:grid-cols-2">
                <Field label="Network name">
                  <Input value={form.wifi.name} maxLength={64} placeholder="e.g. Hotel-Guest" onChange={(e) => setWifi("name", e.target.value)} />
                </Field>
                <Field label="Password">
                  <Input value={form.wifi.password} maxLength={64} placeholder="Leave empty if open" onChange={(e) => setWifi("password", e.target.value)} />
                </Field>
              </div>
            </SettingsCard>
          </div>

          <SaveBar show={hasChanges} onSave={onSave} onDiscard={onDiscard} saving={isSaving} />
        </div>
      )}
    </PageShell>
  );
};

export default Configuration;
