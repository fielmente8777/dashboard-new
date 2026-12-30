import { MessageCircleQuestion, Pencil } from "lucide-react";
import { useState } from "react";
import Button from "../../../../components/ui/Button";
import Notice from "../../../../components/ui/Notice";
import SettingsCard from "../../../../components/ui/SettingsCard";
import { ErrorState, Skeleton } from "../../../../components/ui/States";
import { getApiErrorMessage } from "../../../../redux/api/baseApi";
import StarterQuestionsDialog from "../../../ConversationalTool/InstagramDM/components/StarterQuestionsDialog";
import { DmChannelContext } from "../../../ConversationalTool/InstagramDM/dmChannelContext";
import { MAX_QUESTIONS, MAX_QUESTION_LENGTH } from "../../../ConversationalTool/InstagramDM/starterQuestions";
import { accountLabel } from "../channelSettings";

// One account's questions as guests see them, with Edit (the inbox's own window).
const AccountQuestions = ({ channel, account, hid, viewOnly }) => {
  const [editing, setEditing] = useState(false);
  const accountId = String(account.igAccountId);
  // read fresh each time: they live at Meta, and saving replaces them all
  const saved = channel.useStarterQuestions({ accountId, hid }, { skip: !hid, refetchOnMountOrArgChange: true });
  const questions = saved.currentData || [];

  return (
    <SettingsCard
      icon={MessageCircleQuestion}
      title={accountLabel(channel, account)}
      description={`Up to ${MAX_QUESTIONS} questions, ${MAX_QUESTION_LENGTH} characters each, shown when a guest opens a new chat.`}
      actions={
        <Button variant="secondary" icon={Pencil} disabled={viewOnly || !saved.currentData} onClick={() => setEditing(true)}>
          Edit
        </Button>
      }
    >
      {saved.isError ? (
        <ErrorState message={getApiErrorMessage(saved.error, "Could not load the questions.")} onRetry={saved.refetch} />
      ) : !saved.currentData ? (
        <Skeleton className="h-20" />
      ) : questions.length ? (
        <ol className="flex flex-col gap-1.5">
          {questions.map((question, index) => (
            <li
              key={question}
              className={`rounded-full border px-3 py-1.5 text-sm text-app-text ${channel.theme.quote}`}
            >
              <span className="mr-2 text-xs text-app-text-faint">{index + 1}</span>
              {question}
            </li>
          ))}
        </ol>
      ) : (
        <p className="text-sm text-app-text-muted">No starter questions yet. Guests start with an empty chat.</p>
      )}

      {editing && (
        <StarterQuestionsDialog
          accounts={[account]}
          hid={hid}
          onClose={() => {
            setEditing(false);
            saved.refetch();
          }}
        />
      )}
    </SettingsCard>
  );
};

// Settings › Instagram & Messenger › <channel> › Starter questions
const StarterQuestionsSection = ({ channel, hid, status, viewOnly, onOpen }) => (
  <DmChannelContext.Provider value={channel}>
    <div className="flex w-full max-w-4xl flex-col gap-4">
      {status.state === "loading" && <Skeleton className="h-32" />}
      {status.state !== "loading" && status.state !== "connected" && (
        <Notice
          tone="warning"
          actions={
            <Button variant="secondary" onClick={() => onOpen(`${channel.id}-connection`)}>
              Account & connection
            </Button>
          }
        >
          Connect {channel.name} first. Starter questions are saved on the connected account.
        </Notice>
      )}
      {status.state === "connected" &&
        status.accounts.map((account) => (
          <AccountQuestions
            key={String(account.igAccountId)}
            channel={channel}
            account={account}
            hid={hid}
            viewOnly={viewOnly}
          />
        ))}
      {status.state === "connected" && (
        <Notice>
          A tapped question comes into the {channel.name} inbox like any message, and your AI agent or team
          answers it.
        </Notice>
      )}
    </div>
  </DmChannelContext.Provider>
);

export default StarterQuestionsSection;
