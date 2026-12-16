import { useEffect, useMemo, useState } from "react";
import { useSelector } from "react-redux";
import { useApiAction } from "../../../hooks/useApiAction";
import { useImageUpload } from "../../../hooks/useImageUpload";
import { hasTenant, useTenant } from "../../../hooks/useTenant";
import { useGetBusinessCategoryQuery } from "../../../redux/api/businessCategoryApi";
import { useGetEazbotQuery, useSaveEazbotMutation } from "../../../redux/api/eazbotApi";
import { selectCurrentLocation } from "../../../redux/slice/UserSlice";
import { QuestionPresets } from "../eazbotQuestions";
import { toForm, toPayload, withDefaults } from "../eazbotUtils";

const same = (a, b) => JSON.stringify(a) === JSON.stringify(b);

// Loads the location's Eazbot into an editable draft; save() publishes it.
//
// The draft is (re)built from the server copy only when the property changes
// or when there are no unsaved edits. Before, it was rebuilt every time the
// profile, the location or the bot query reloaded, so questions the user had
// edited jumped back, and a new bot's starter questions showed first and were
// then replaced.
export const useEazbot = () => {
  const run = useApiAction();
  const tenant = useTenant();
  const bot = useGetEazbotQuery(tenant, { skip: !hasTenant(tenant) });
  const category = useGetBusinessCategoryQuery();
  const [saveEazbot, { isLoading: isSaving }] = useSaveEazbotMutation();
  const { upload, isUploading } = useImageUpload();
  const profile = useSelector((state) => state.userProfile.user?.Profile);
  const location = useSelector(selectCurrentLocation);

  // currentData is this property's bot (null: none yet); `data` would still
  // hold the previous property's bot while the new one loads
  const current = bot.currentData;
  // a failed category answer only means the hotel questions are used
  const categoryReady = category.data !== undefined || category.isError;
  const kind = QuestionPresets.kindOf(category.data?.current?.code);

  const initial = useMemo(() => {
    if (current === undefined || !categoryReady) return null;
    return withDefaults(toForm(current), {
      // the hotel name; a location's "local" is often its address
      name: profile?.hotelName || location?.local,
      email: profile?.hotelEmail,
      phone: profile?.hotelPhone,
      kind,
    });
  }, [current, categoryReady, kind, location?.local, profile?.hotelName, profile?.hotelEmail, profile?.hotelPhone]);

  const [form, setForm] = useState(null);
  // what the draft was loaded from (or last published): "unsaved" is measured against it
  const [baseline, setBaseline] = useState(null);
  // the property the draft belongs to
  const [loadedHid, setLoadedHid] = useState(null);

  useEffect(() => {
    if (!initial) return;
    const otherProperty = loadedHid !== tenant.hid;
    if (!otherProperty && form && !same(form, baseline)) return; // keep the user's edits
    setLoadedHid(tenant.hid);
    setForm(initial);
    setBaseline(initial);
    // form and baseline are read, not watched: only a new server copy rebuilds the draft
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [initial, tenant.hid]);

  const isDirty = Boolean(form && baseline) && !same(form, baseline);

  const setField = (key, value) => setForm((prev) => ({ ...prev, [key]: value }));

  // --- questions (chat_flow): built-in keys stay; clients add their own ---
  const updateFlow = (update) =>
    setForm((prev) => ({ ...prev, chat_flow: update(prev.chat_flow) }));

  const setQuestion = (index, changes) =>
    updateFlow((flow) => flow.map((q, i) => (i === index ? { ...q, ...changes } : q)));

  const addQuestion = (type) => updateFlow((flow) => [...flow, QuestionPresets.custom(type)]);

  const removeQuestion = (index) => updateFlow((flow) => flow.filter((_, i) => i !== index));

  // up (-1) or down (+1) one place
  const moveQuestion = (index, by) =>
    updateFlow((flow) => {
      const to = index + by;
      if (to < 0 || to >= flow.length) return flow;
      const next = [...flow];
      [next[index], next[to]] = [next[to], next[index]];
      return next;
    });

  const setOptions = (index, update) =>
    updateFlow((flow) =>
      flow.map((q, i) => (i === index ? { ...q, options: update(q.options || []) } : q)),
    );

  const setOption = (index, optionIndex, changes) =>
    setOptions(index, (options) =>
      options.map((o, i) => (i === optionIndex ? { ...o, ...changes } : o)),
    );

  const addOption = (index) =>
    setOptions(index, (options) => [
      ...options,
      { label: "New option", value: `option_${options.length + 1}`, active: true },
    ]);

  const removeOption = (index, optionIndex) =>
    setOptions(index, (options) => options.filter((_, i) => i !== optionIndex));

  // the avatar is uploaded straight away; the draft keeps its URL
  const uploadAvatar = async (file) => {
    const url = await upload(file);
    if (url) setField("avatar_url", url);
  };

  // publishes every section of the draft at once
  // what was published becomes the baseline, so the reload that follows
  // shows exactly the questions the user published
  const save = async () => {
    const payload = toPayload(form);
    const published = await run(saveEazbot({ hid: tenant.hid, bot: payload }), {
      success: "Eazbot published",
      error: "Could not publish the chatbot.",
    });
    if (published) {
      setForm(payload);
      setBaseline(payload);
    }
    return published;
  };

  return {
    tenant,
    bot,
    form,
    isDirty,
    isSaving,
    isUploading,
    kind,
    // false while another property's bot loads, so its draft is never shown
    isReady: Boolean(initial && form) && loadedHid === tenant.hid,
    setField,
    setQuestion,
    addQuestion,
    removeQuestion,
    moveQuestion,
    setOption,
    addOption,
    removeOption,
    uploadAvatar,
    save,
    isNew: !current,
    discard: () => setForm(baseline),
  };
};
