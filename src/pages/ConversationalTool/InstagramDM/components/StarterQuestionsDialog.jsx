import { useState } from "react";
import Button from "../../../../components/ui/Button";
import Dialog from "../../../../components/ui/Dialog";
import { Field, FieldError, Input, Select } from "../../../../components/ui/Field";
import Notice from "../../../../components/ui/Notice";
import { ErrorState, Skeleton } from "../../../../components/ui/States";
import { useApiAction } from "../../../../hooks/useApiAction";
import { getApiErrorMessage } from "../../../../redux/api/baseApi";
import { useDmChannel } from "../dmChannelContext";
import {
  MAX_QUESTIONS,
  MAX_QUESTION_LENGTH,
  STARTER_EXAMPLES,
  cleanQuestions,
  duplicateQuestion,
  sameQuestions,
  toFields,
} from "../starterQuestions";

const accountId = (account) => String(account.igAccountId);

// The four fields of one account. Give it `key` = the account, so another account starts fresh.
const QuestionsForm = ({ saved, account, hid, onClose }) => {
  const run = useApiAction();
  const channel = useDmChannel();
  const [save, { isLoading: saving }] = channel.useSaveStarterQuestions();
  const [fields, setFields] = useState(() => toFields(saved));

  const questions = cleanQuestions(fields);
  const duplicate = duplicateQuestion(questions);
  const changed = !sameQuestions(questions, saved);

  const handleSubmit = async (e) => {
    e.preventDefault();
    if (saving || !changed || duplicate) return;
    const result = await run(save({ accountId: accountId(account), hid, questions }), {
      success: questions.length
        ? `Starter questions are now on ${channel.name}`
        : `Starter questions removed from ${channel.name}`,
      error: "Could not save the questions. Please try again.",
    });
    if (result) onClose();
  };

  return (
    <form onSubmit={handleSubmit} className="space-y-3">
      {fields.map((value, index) => (
        <Field
          key={index}
          label={`Question ${index + 1}`}
          hint={value.length > MAX_QUESTION_LENGTH - 20 ? `${value.length} of ${MAX_QUESTION_LENGTH} characters` : undefined}
        >
          <Input
            value={value}
            maxLength={MAX_QUESTION_LENGTH}
            disabled={saving}
            placeholder={`e.g. ${STARTER_EXAMPLES[index]}`}
            onChange={(e) => setFields(fields.map((item, i) => (i === index ? e.target.value : item)))}
          />
        </Field>
      ))}
      <FieldError>{duplicate && `"${duplicate}" is there twice.`}</FieldError>

      <Notice>
        Guests see these on your {channel.name} as soon as you save, before their first message. A tapped
        question comes into this inbox like any message, and your AI agent or team answers it.
      </Notice>

      <div className="flex flex-wrap justify-end gap-2 pt-1">
        {fields.some(Boolean) && (
          <Button
            type="button"
            variant="ghost"
            className="mr-auto"
            disabled={saving}
            onClick={() => setFields(toFields([]))}
          >
            Clear all
          </Button>
        )}
        <Button type="button" variant="secondary" disabled={saving} onClick={onClose}>
          Cancel
        </Button>
        <Button type="submit" loading={saving} disabled={!changed || Boolean(duplicate)}>
          Save
        </Button>
      </div>
    </form>
  );
};

// The questions a guest can tap before writing anything (Meta: "ice breakers"), per connected
// account. They live at Meta: read when this opens, replaced as a whole on save.
//   accounts - the connected accounts (at least one)   onClose()
const StarterQuestionsDialog = ({ accounts, hid, onClose }) => {
  const channel = useDmChannel();
  const [chosen, setChosen] = useState(accountId(accounts[0]));
  const account = accounts.find((item) => accountId(item) === chosen) || accounts[0];
  // always the newest: saving replaces them all, so an old copy would undo a colleague's change
  const saved = channel.useStarterQuestions(
    { accountId: accountId(account), hid },
    { skip: !hid, refetchOnMountOrArgChange: true },
  );

  return (
    <Dialog
      open
      sheetOnPhone
      title="Starter questions"
      description={`Up to ${MAX_QUESTIONS} questions guests can tap when they open a new ${channel.name} chat with you.`}
      onClose={onClose}
    >
      {accounts.length > 1 && (
        <Field label={channel.id === "messenger" ? "Page" : "Account"} as="div" className="mb-4">
          <Select
            aria-label={channel.id === "messenger" ? "Page" : "Account"}
            value={chosen}
            options={accounts.map((item) => ({
              value: accountId(item),
              label: channel.accountName(item.igUsername) || accountId(item),
            }))}
            onChange={(e) => setChosen(e.target.value)}
          />
        </Field>
      )}

      {saved.isError ? (
        <ErrorState
          message={getApiErrorMessage(saved.error, "Could not load the questions.")}
          onRetry={saved.refetch}
        />
      ) : saved.currentData && !saved.isFetching ? (
        <QuestionsForm
          key={accountId(account)}
          saved={saved.currentData}
          account={account}
          hid={hid}
          onClose={onClose}
        />
      ) : (
        <div className="space-y-4" aria-busy="true" aria-label="Loading">
          {STARTER_EXAMPLES.map((example) => (
            <Skeleton key={example} className="h-14 rounded-lg" />
          ))}
        </div>
      )}
    </Dialog>
  );
};

export default StarterQuestionsDialog;
