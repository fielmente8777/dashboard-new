import DmInbox from "../InstagramDM/DmInbox";
import { MESSENGER } from "../InstagramDM/dmChannels";

// The Messenger tab of the inbox: the messages guests send to the hotel's Facebook Page.
// The screens are the Instagram ones (InstagramDM/), with Messenger's settings.
const Messenger = () => <DmInbox channel={MESSENGER} />;

export default Messenger;
