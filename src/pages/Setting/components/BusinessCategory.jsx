import { Briefcase, Pencil } from "lucide-react";
import { useState } from "react";
import Badge from "../../../components/ui/Badge";
import Button from "../../../components/ui/Button";
import { Field, Input, Select } from "../../../components/ui/Field";
import Icon from "../../../components/ui/Icon";
import SettingsCard from "../../../components/ui/SettingsCard";
import { Skeleton } from "../../../components/ui/States";
import { useApiAction } from "../../../hooks/useApiAction";
import {
  useGetBusinessCategoryQuery,
  useSetBusinessCategoryMutation,
} from "../../../redux/api/businessCategoryApi";

const FORM_ID = "business-category-form";
const OTHER = "__other";

// What kind of business this account is: a hotel, a resort, a travel company ...
// "Other" adds the typed name to the list, so other businesses can pick it too.
const BusinessCategory = ({ id }) => {
  const run = useApiAction();
  const { data, isLoading, isError } = useGetBusinessCategoryQuery();
  const [save, { isLoading: saving }] = useSetBusinessCategoryMutation();
  const [editing, setEditing] = useState(false);
  const [choice, setChoice] = useState("");
  const [other, setOther] = useState("");
  const [error, setError] = useState("");

  const current = data?.current || null;
  const canChange = Boolean(data?.canChange);
  const options = [
    { value: "", label: "Choose a category" },
    ...(data?.categories || []).map((c) => ({ value: c.code, label: c.name })),
    { value: OTHER, label: "Other (type it)" },
  ];

  const start = () => {
    setChoice(current?.code && data?.categories?.some((c) => c.code === current.code) ? current.code : "");
    setOther("");
    setError("");
    setEditing(true);
  };

  const submit = async (event) => {
    event.preventDefault();
    if (!choice) return setError("Choose a category.");
    const name = other.trim().replace(/\s+/g, " ");
    if (choice === OTHER && name.length < 2) return setError("Type your kind of business.");
    if (choice === current?.code) return setEditing(false);

    const response = await run(save(choice === OTHER ? { name } : { code: choice }), {
      success: "Business category saved",
      error: "Could not save the business category.",
    });
    if (response) setEditing(false);
  };

  return (
    <SettingsCard
      id={id}
      icon={Briefcase}
      title="Business category"
      description="What kind of business this is: a hotel, a resort, a travel company and so on."
      footer={
        editing ? (
          <>
            <span>Can't find yours? Pick Other and type it.</span>
            <Button variant="secondary" size="sm" onClick={() => setEditing(false)} disabled={saving}>
              Cancel
            </Button>
            <Button type="submit" form={FORM_ID} size="sm" loading={saving}>
              Save
            </Button>
          </>
        ) : (
          <>
            <span>
              {canChange ? "Only the account owner or an admin can change it." : "Ask the account owner to change it."}
            </span>
            {canChange && (
              <Button variant="secondary" size="sm" icon={Pencil} onClick={start} disabled={isLoading || isError}>
                {current ? "Change" : "Choose"}
              </Button>
            )}
          </>
        )
      }
    >
      {isLoading ? (
        <Skeleton className="h-11" />
      ) : editing ? (
        <form id={FORM_ID} onSubmit={submit} className="grid max-w-md gap-3">
          <Field error={choice === OTHER ? "" : error} as="div">
            <Select
              aria-label="Business category"
              options={options}
              value={choice}
              onChange={(e) => {
                setChoice(e.target.value);
                setError("");
              }}
              disabled={saving}
            />
          </Field>
          {choice === OTHER && (
            <Field label="Your kind of business" error={error}>
              <Input
                autoFocus
                maxLength={60}
                value={other}
                onChange={(e) => {
                  setOther(e.target.value);
                  setError("");
                }}
                placeholder="e.g. Adventure camp"
                disabled={saving}
              />
            </Field>
          )}
        </form>
      ) : (
        <div className="flex min-w-0 items-center gap-3 rounded-lg border border-app-border! px-3 py-2.5">
          <Icon icon={Briefcase} size="sm" tone="muted" />
          <span className="min-w-0 flex-1 truncate text-sm text-app-text">
            {isError ? (
              <span className="text-app-text-faint">Could not load the category.</span>
            ) : (
              current?.name || <span className="text-app-text-faint">Not chosen yet</span>
            )}
          </span>
          {current && !current.isActive && <Badge>No longer listed</Badge>}
        </div>
      )}
    </SettingsCard>
  );
};

export default BusinessCategory;
