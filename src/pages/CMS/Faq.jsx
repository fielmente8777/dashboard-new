import { HelpCircle } from "lucide-react";
import { Field, Input, Textarea } from "../../components/ui/Field";
import ContentListPage from "./components/ContentListPage";

const ANSWER_MAX = 5000;

const FaqForm = ({ value, set }) => (
  <div className="space-y-4">
    <Field label="Question">
      <Input autoFocus maxLength={500} value={value.question} onChange={(e) => set({ question: e.target.value })} placeholder="e.g. What time is check-in?" />
    </Field>
    <Field label="Answer" hint={`${value.answer.length}/${ANSWER_MAX}`}>
      <Textarea rows={6} maxLength={ANSWER_MAX} value={value.answer} onChange={(e) => set({ answer: e.target.value })} placeholder="Write the answer guests see" />
    </Field>
  </div>
);

// FAQ on gian-new (/api/v1/website/content/faq): add, edit, delete and order.
const Faq = () => (
  <ContentListPage
    section="faq"
    title="FAQs"
    description="Questions and answers shown on your website. Click a question to edit it."
    noun="FAQ"
    emptyIcon={HelpCircle}
    emptyText="Answer what guests ask most: check-in time, parking, pets, meals."
    emptyItem={{ question: "", answer: "" }}
    Form={FaqForm}
    validate={(f) => (!f.question.trim() ? "Write the question" : !f.answer.trim() ? "Write the answer" : null)}
    card={(item) => ({ title: item.question, body: item.answer })}
    layout="rows"
  />
);

export default Faq;
