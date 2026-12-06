/**
 * Hindi for the app, without touching every component: the English UI is the source, and while Hindi is on
 * a translator swaps visible text and labels in place (and puts the English back when you switch).
 * Anything inside translate="no" (messages, file names, poll answers, codes) is never touched.
 */
export type Lang = "en" | "hi"
const KEY = "sharehat.lang"

export function getLang(): Lang {
  try {
    const v = localStorage.getItem(KEY)
    if (v === "hi" || v === "en") return v
  } catch {
    /* private mode */
  }
  return typeof navigator !== "undefined" && /^hi\b/i.test(navigator.language) ? "hi" : "en"
}

const listeners = new Set<() => void>()
export const subscribeLang = (f: () => void) => (listeners.add(f), () => void listeners.delete(f))
export function setLang(l: Lang) {
  try {
    localStorage.setItem(KEY, l)
  } catch {
    /* ignore */
  }
  listeners.forEach((f) => f())
}

// ───────────────────────────── Dictionary ─────────────────────────────
const D: Record<string, string> = {
  // Navigation and layout
  Connect: "कनेक्ट",
  "Chat & files": "चैट और फ़ाइलें",
  Chat: "चैट",
  Files: "फ़ाइलें",
  Session: "सेशन",
  Help: "मदद",
  Menu: "मेन्यू",
  "Session and help": "सेशन और मदद",
  Sections: "सेक्शन",
  "Expand sidebar": "साइडबार खोलें",
  "Collapse sidebar": "साइडबार बंद करें",
  "About ShareHat": "ShareHat के बारे में",
  "How it works": "यह कैसे काम करता है",
  Privacy: "प्राइवेसी",
  "Chrome extension": "Chrome एक्सटेंशन",
  "You’re": "आप",
  "Copy link": "लिंक कॉपी करें",
  "Leave group": "ग्रुप छोड़ें",
  "End session": "सेशन खत्म करें",
  "Room closes in": "रूम बंद होगा",
  "Time left in this room": "इस रूम में बचा समय",
  Language: "भाषा",
  "(you)": "(आप)",
  // Status
  "Connected · ShareHat": "कनेक्टेड · ShareHat",
  Connected: "कनेक्टेड",
  direct: "सीधा",
  "via relay": "रिले से",
  Relayed: "रिले से",
  "Connecting…": "कनेक्ट हो रहा है…",
  Connecting: "कनेक्ट हो रहा है",
  Failed: "नहीं हो पाया",
  Ended: "खत्म",
  "Can’t reach ShareHat": "ShareHat तक नहीं पहुँच पा रहे",
  Offline: "ऑफ़लाइन",
  "Starting…": "शुरू हो रहा है…",
  Starting: "शुरू हो रहा है",
  "Looking for a device": "डिवाइस ढूँढ रहे हैं",
  Looking: "ढूँढ रहे हैं",
  encrypted: "एन्क्रिप्टेड",
  "not connected": "कनेक्ट नहीं",
  // Connect screen
  "Connect a device": "डिवाइस कनेक्ट करें",
  "Open ShareHat on the other device. No app needed.": "दूसरे डिवाइस पर ShareHat खोलें। कोई ऐप नहीं चाहिए।",
  "Pair a device": "डिवाइस जोड़ें",
  "Looking for your other device": "आपका दूसरा डिवाइस ढूँढ रहे हैं",
  ". Type this code on the other device.": "। यह कोड दूसरे डिवाइस पर टाइप करें।",
  "Copy invite link": "इनवाइट लिंक कॉपी करें",
  "Share link": "लिंक शेयर करें",
  "New code": "नया कोड",
  "Create group": "ग्रुप बनाएँ",
  "Back to 1-to-1": "1-से-1 पर वापस",
  "Hide QR": "QR छिपाएँ",
  "Show QR": "QR दिखाएँ",
  or: "या",
  "Have a code from another device?": "दूसरे डिवाइस का कोड है?",
  "Scan QR": "QR स्कैन करें",
  "Their code": "उनका कोड",
  "Joining…": "जुड़ रहे हैं…",
  Join: "जुड़ें",
  "Not case-sensitive.": "छोटे-बड़े अक्षर से फ़र्क नहीं पड़ता।",
  "Scan their QR": "उनका QR स्कैन करें",
  "Scan their QR code": "उनका QR कोड स्कैन करें",
  "Point your camera at the code on the other screen.": "कैमरा दूसरी स्क्रीन के कोड पर रखें।",
  "Camera access is off": "कैमरा की अनुमति बंद है",
  "Allow camera access in your browser’s site settings, or type the code instead.": "ब्राउज़र की साइट सेटिंग में कैमरा की अनुमति दें, या कोड टाइप करें।",
  "Type the code instead": "कोड टाइप करें",
  "Encrypted in transit · Nothing stored · Room closes in 30 minutes": "रास्ते में एन्क्रिप्टेड · कुछ भी सेव नहीं होता · रूम 30 मिनट में बंद",
  "Invite link copied": "इनवाइट लिंक कॉपी हो गया",
  "Link copied": "लिंक कॉपी हो गया",
  "Couldn’t copy. Share the code instead.": "कॉपी नहीं हो पाया। कोड शेयर करें।",
  "Found it. Connecting…": "मिल गया। कनेक्ट हो रहा है…",
  "Group room": "ग्रुप रूम",
  "Your devices": "आपके डिवाइस",
  "Online now": "अभी ऑनलाइन",
  Forget: "भूल जाएँ",
  "Creating a code": "कोड बन रहा है",
  "QR code for the invite link": "इनवाइट लिंक का QR कोड",
  "Found the room": "रूम मिल गया",
  "Opening a direct, encrypted channel": "सीधा, एन्क्रिप्टेड चैनल खुल रहा है",
  "Ready to share": "शेयर के लिए तैयार",
  "Joining room": "रूम में जुड़ रहे हैं",
  "Keep this screen open. You can start typing; messages send as soon as the channel opens.": "यह स्क्रीन खुली रखें। आप टाइप करना शुरू कर सकते हैं; चैनल खुलते ही मैसेज चले जाएँगे।",
  "Connection progress": "कनेक्शन की प्रगति",
  "If this takes longer than 30 seconds, we’ll tell you why and what to try.": "अगर 30 सेकंड से ज़्यादा लगे, तो हम वजह और उपाय बताएँगे।",
  "Couldn’t connect": "कनेक्ट नहीं हो पाया",
  "The network may be blocking it. Try again, or switch one device to mobile data.": "शायद नेटवर्क इसे रोक रहा है। फिर कोशिश करें, या एक डिवाइस को मोबाइल डेटा पर करें।",
  "Try again": "फिर कोशिश करें",
  "Session ended": "सेशन खत्म हुआ",
  "You were removed from the group": "आपको ग्रुप से हटा दिया गया",
  "The other device ended the session": "दूसरे डिवाइस ने सेशन खत्म किया",
  "Rooms close after 30 minutes. Nothing is kept.": "रूम 30 मिनट बाद बंद हो जाते हैं। कुछ भी नहीं रखा जाता।",
  "Deleted on both devices. Nothing is kept.": "दोनों डिवाइस से हटा दिया गया। कुछ भी नहीं रखा जाता।",
  "Start a new session": "नया सेशन शुरू करें",
  "This link has expired": "यह लिंक एक्सपायर हो गया है",
  "Start my own session": "अपना सेशन शुरू करें",
  "Enter a code": "कोड डालें",
  "You’re offline": "आप ऑफ़लाइन हैं",
  "We’ll reconnect as soon as you’re back online.": "ऑनलाइन आते ही हम फिर से जोड़ देंगे।",
  Reload: "रीलोड करें",
  // Join errors
  "That code doesn’t look right": "यह कोड सही नहीं लग रहा",
  "Codes are 6 letters (A–F) and numbers. Check for a typo.": "कोड में 6 अक्षर (A–F) और अंक होते हैं। टाइपो देख लें।",
  "No room has this code": "इस कोड का कोई रूम नहीं है",
  "Check it against the other screen. The code changes if they tap New code.": "दूसरी स्क्रीन से मिलाएँ। ‘नया कोड’ दबाने पर कोड बदल जाता है।",
  "This room has closed": "यह रूम बंद हो गया है",
  "Rooms close 30 minutes after they’re created, and everything in them is gone.": "रूम बनने के 30 मिनट बाद बंद हो जाते हैं, और उनमें सब कुछ मिट जाता है।",
  "That session has ended": "वह सेशन खत्म हो गया है",
  "The other device ended it. Ask them for a new code.": "दूसरे डिवाइस ने इसे खत्म किया। उनसे नया कोड माँगें।",
  "This room is full": "यह रूम भर गया है",
  "It already has as many devices as it can take. Ask for a fresh code, or start your own session.": "इसमें जितने डिवाइस आ सकते हैं, उतने हो चुके हैं। नया कोड माँगें, या अपना सेशन शुरू करें।",
  "That’s your own code": "यह आपका अपना कोड है",
  "Enter the code shown on the other device.": "दूसरे डिवाइस पर दिखा कोड डालें।",
  "Too many attempts": "बहुत ज़्यादा कोशिशें",
  "Wait a few seconds, then try again.": "कुछ सेकंड रुकें, फिर कोशिश करें।",
  "This group is locked": "यह ग्रुप लॉक है",
  "The person who made it has stopped new people joining. Ask them to unlock it.": "बनाने वाले ने नए लोगों का जुड़ना रोक दिया है। उनसे अनलॉक करने को कहें।",
  // Chat header
  "People in this group": "इस ग्रुप के लोग",
  Group: "ग्रुप",
  "Other device": "दूसरा डिवाइस",
  "Not connected yet": "अभी कनेक्ट नहीं",
  "Waiting for people to join": "लोगों के जुड़ने का इंतज़ार",
  "Not connected.": "कनेक्ट नहीं।",
  "Group members": "ग्रुप के सदस्य",
  Members: "सदस्य",
  "Nudge everyone": "सबको हिलाएँ",
  Nudge: "हिलाएँ",
  "Chat settings": "चैट सेटिंग",
  Show: "दिखाएँ",
  All: "सब",
  Messages: "मैसेज",
  "Save all": "सब सेव करें",
  "Messages and files": "मैसेज और फ़ाइलें",
  "No files yet": "अभी कोई फ़ाइल नहीं",
  "Nothing here yet": "अभी यहाँ कुछ नहीं",
  "Drop a file here to send it.": "भेजने के लिए फ़ाइल यहाँ छोड़ें।",
  "Type a message, or drop a file.": "मैसेज टाइप करें, या फ़ाइल छोड़ें।",
  Remember: "याद रखें",
  "Next time, connect with one tap, no code.": "अगली बार एक टैप में कनेक्ट करें, बिना कोड के।",
  "Not now": "अभी नहीं",
  "Files stay only in this tab. Save them before you end.": "फ़ाइलें सिर्फ़ इस टैब में रहती हैं। खत्म करने से पहले सेव कर लें।",
  "You’re connected": "आप कनेक्ट हैं",
  "The other device": "दूसरा डिवाइस",
  Room: "रूम",
  "One room, two devices. End this session to pair another.": "एक रूम, दो डिवाइस। दूसरा जोड़ने के लिए यह सेशन खत्म करें।",
  "Reconnecting to": "फिर से जुड़ रहे हैं:",
  "Keep ShareHat open on both devices.": "दोनों डिवाइस पर ShareHat खुला रखें।",
  "Lost connection to": "कनेक्शन टूटा:",
  "Your chat is still here. Messages you type will send once you’re back.": "आपकी चैट यहीं है। वापस जुड़ते ही टाइप किए मैसेज चले जाएँगे।",
  Reconnecting: "फिर से जुड़ रहे हैं",
  Reconnect: "फिर से जोड़ें",
  // Settings
  "Only activity is shared, never what you type. Alerts stay on this device.": "सिर्फ़ गतिविधि शेयर होती है, आप क्या टाइप करते हैं वो नहीं। अलर्ट इसी डिवाइस पर रहते हैं।",
  "Show my activity": "मेरी गतिविधि दिखाएँ",
  "Typing, choosing or dropping files, away, copied and saved.": "टाइपिंग, फ़ाइल चुनना या छोड़ना, दूर होना, कॉपी और सेव किया।",
  "Read receipts": "पढ़ने की रसीद",
  "Turn off and you won’t send or see “seen” ticks.": "बंद करने पर आप “देखा” टिक न भेजेंगे, न देखेंगे।",
  Notifications: "नोटिफ़िकेशन",
  "Alert me when something arrives while ShareHat is in the background. Secrets and codes are never shown.": "ShareHat बैकग्राउंड में हो और कुछ आए तो बताएँ। सीक्रेट और कोड कभी नहीं दिखते।",
  "Notifications are blocked": "नोटिफ़िकेशन ब्लॉक हैं",
  "Allow them for this site in your browser settings.": "ब्राउज़र सेटिंग में इस साइट के लिए अनुमति दें।",
  Appearance: "दिखावट",
  "Light, dark, or match this device.": "लाइट, डार्क, या इस डिवाइस जैसा।",
  Auto: "ऑटो",
  light: "लाइट",
  dark: "डार्क",
  Light: "लाइट",
  Dark: "डार्क",
  Sounds: "आवाज़ें",
  "A soft ping for new messages and files in the background.": "बैकग्राउंड में नए मैसेज और फ़ाइलों पर हल्की आवाज़।",
  "English or Hindi.": "अंग्रेज़ी या हिन्दी।",
  // Members
  Code: "कोड",
  ". Everyone here sees every message and file.": "। यहाँ सब हर मैसेज और फ़ाइल देखते हैं।",
  "Created this group": "यह ग्रुप बनाया",
  Member: "सदस्य",
  Device: "डिवाइस",
  away: "दूर",
  "typing…": "टाइप कर रहे हैं…",
  online: "ऑनलाइन",
  "reconnecting…": "फिर से जुड़ रहे हैं…",
  Remove: "हटाएँ",
  "No one has joined yet. Share the code.": "अभी कोई नहीं जुड़ा। कोड शेयर करें।",
  "Lock group": "ग्रुप लॉक करें",
  "Stop anyone new from joining.": "किसी नए को जुड़ने से रोकें।",
  "Group is locked": "ग्रुप लॉक है",
  "Group is full": "ग्रुप भर गया है",
  // Composer
  "Couldn’t read that folder": "वह फ़ोल्डर पढ़ा नहीं जा सका",
  "Secret · disappears after they open it": "सीक्रेट · खोलने के बाद गायब हो जाएगा",
  "Disappears after": "इतनी देर बाद गायब",
  "Looks like a one-time code": "यह वन-टाइम कोड लग रहा है",
  "Send as OTP": "OTP की तरह भेजें",
  "Send as text": "टेक्स्ट की तरह भेजें",
  "Attached files": "जोड़ी गई फ़ाइलें",
  "Flick up to send just this file": "सिर्फ़ यह फ़ाइल भेजने के लिए ऊपर फेंकें",
  "Flick a file up to send just that one": "सिर्फ़ एक फ़ाइल भेजनी हो तो उसे ऊपर फेंकें",
  "Files or photos": "फ़ाइलें या फ़ोटो",
  "A whole folder": "पूरा फ़ोल्डर",
  Doodle: "डूडल",
  Poll: "पोल",
  "Polls send once a device is connected.": "डिवाइस कनेक्ट होने पर ही पोल जाएगा।",
  "Attach files, a doodle or a poll": "फ़ाइलें, डूडल या पोल जोड़ें",
  "Cancel secret": "सीक्रेट रद्द करें",
  "Send a secret (password or PIN)": "सीक्रेट भेजें (पासवर्ड या PIN)",
  "Send a secret": "सीक्रेट भेजें",
  Message: "मैसेज",
  "Password, PIN or secret": "पासवर्ड, PIN या सीक्रेट",
  "Hide secret": "सीक्रेट छिपाएँ",
  "Show secret": "सीक्रेट दिखाएँ",
  "Add a message (optional)": "मैसेज जोड़ें (ज़रूरी नहीं)",
  "Type a message": "मैसेज टाइप करें",
  "Send secret": "सीक्रेट भेजें",
  Send: "भेजें",
  "Queue message": "मैसेज कतार में रखें",
  "Record a voice note": "वॉइस नोट रिकॉर्ड करें",
  "Drop to attach": "जोड़ने के लिए छोड़ें",
  "Delete recording": "रिकॉर्डिंग हटाएँ",
  "Send voice note": "वॉइस नोट भेजें",
  "Voice notes aren’t supported in this browser": "इस ब्राउज़र में वॉइस नोट नहीं चलते",
  "Allow the microphone to record a voice note": "वॉइस नोट के लिए माइक्रोफ़ोन की अनुमति दें",
  "Hold on a bit longer to record": "थोड़ी देर और रिकॉर्ड करें",
  "Ready to send": "भेजने के लिए तैयार",
  "Connect a device, then tap Send.": "डिवाइस कनेक्ट करें, फिर ‘भेजें’ दबाएँ।",
  "This message breaks ShareHat’s guidelines": "यह मैसेज ShareHat के नियमों के ख़िलाफ़ है",
  "Explicit or abusive messages can’t be sent. Please edit it.": "अश्लील या गाली वाले मैसेज नहीं भेजे जा सकते। कृपया इसे बदलें।",
  "This might come across as offensive": "यह किसी को बुरा लग सकता है",
  "Edit it, or send it anyway.": "इसे बदलें, या फिर भी भेजें।",
  Edit: "बदलें",
  "Send anyway": "फिर भी भेजें",
  "This poll breaks ShareHat’s guidelines. Please edit it.": "यह पोल ShareHat के नियमों के ख़िलाफ़ है। कृपया इसे बदलें।",
  "Waiting for the other device to let you in": "दूसरे डिवाइस के अनुमति देने का इंतज़ार",
  "Waiting for them to let you in": "उनके अनुमति देने का इंतज़ार",
  Allow: "अनुमति दें",
  Decline: "मना करें",
  Cancel: "रद्द करें",
  "They didn’t let you in": "उन्होंने आपको अंदर नहीं आने दिया",
  "The other device declined. Check you have the right code, or ask them to try again.": "दूसरे डिवाइस ने मना कर दिया। कोड जाँचें, या उनसे फिर कोशिश करने को कहें।",
  "No answer from the other device": "दूसरे डिवाइस से कोई जवाब नहीं",
  "They didn’t tap Allow within a minute. Ask them to keep ShareHat open, then try again.": "उन्होंने एक मिनट में ‘अनुमति दें’ नहीं दबाया। उनसे ShareHat खुला रखने को कहें, फिर कोशिश करें।",
  "Someone else is asking to join": "कोई और जुड़ने की अनुमति माँग रहा है",
  "The other device is answering another request. Try again in a moment.": "दूसरा डिवाइस किसी और अनुरोध का जवाब दे रहा है। थोड़ी देर में फिर कोशिश करें।",
  "Unknown device": "अनजान डिवाइस",
  "wants to join": "जुड़ना चाहते हैं",
  "They’ll see": "उन्हें दिखेगा:",
  "asking to join.": "जुड़ने की अनुमति माँग रहे हैं।",
  // Conversation
  "New voice note": "नया वॉइस नोट",
  "New secret. Reveal it when no one is around.": "नया सीक्रेट। जब आसपास कोई न हो तब खोलें।",
  Conversation: "बातचीत",
  You: "आप",
  Them: "वे",
  "Jump to latest": "नवीनतम पर जाएँ",
  Queued: "कतार में",
  Seen: "देखा",
  Delivered: "पहुँच गया",
  "One-time code": "वन-टाइम कोड",
  "Copied. Copy code again": "कॉपी हो गया। फिर से कॉपी करें",
  "Copy code": "कोड कॉपी करें",
  Copied: "कॉपी हो गया",
  "Copied. Copy again": "कॉपी हो गया। फिर से कॉपी करें",
  "Copy message": "मैसेज कॉपी करें",
  Copy: "कॉपी",
  "Sends when connected": "कनेक्ट होने पर जाएगा",
  Sent: "भेजा",
  Received: "मिला",
  Cancelled: "रद्द",
  "continues when you reconnect": "फिर से जुड़ने पर आगे चलेगा",
  "connection lost": "कनेक्शन टूट गया",
  "Save a copy": "कॉपी सेव करें",
  Saved: "सेव हो गया",
  Save: "सेव करें",
  "Send it again once reconnected.": "फिर से जुड़ने पर दोबारा भेजें।",
  "Secret disappeared": "सीक्रेट गायब हो गया",
  "Secret sent": "सीक्रेट भेजा",
  Hidden: "छिपा हुआ",
  Opened: "खोला गया",
  "Not opened yet": "अभी खोला नहीं गया",
  Secret: "सीक्रेट",
  Disappears: "गायब होगा",
  Reveal: "खोलें",
  "Make sure no one is around you": "देख लें कि आसपास कोई न हो",
  "This secret shows once and disappears": "यह सीक्रेट एक बार दिखेगा और खोलने के",
  "after you open it. Check that no one can see your screen.": "बाद गायब हो जाएगा। देख लें कि कोई आपकी स्क्रीन न देख रहा हो।",
  "Reveal now": "अभी खोलें",
  "Time before the secret disappears": "सीक्रेट गायब होने में बचा समय",
  React: "प्रतिक्रिया दें",
  "Pick a reaction": "प्रतिक्रिया चुनें",
  "Open link": "लिंक खोलें",
  "Zipping…": "ज़िप हो रहा है…",
  Close: "बंद करें",
  "Previous photo": "पिछली फ़ोटो",
  "Next photo": "अगली फ़ोटो",
  "Pause voice note": "वॉइस नोट रोकें",
  "Save voice note": "वॉइस नोट सेव करें",
  // Dialogs
  "Leave this group?": "यह ग्रुप छोड़ें?",
  "End the group for everyone?": "सबके लिए ग्रुप खत्म करें?",
  "End this session for both devices?": "दोनों डिवाइस के लिए यह सेशन खत्म करें?",
  "End this session?": "यह सेशन खत्म करें?",
  "Your chat is cleared on this device. The others can keep going.": "इस डिवाइस से आपकी चैट मिट जाएगी। बाकी लोग जारी रख सकते हैं।",
  "The room is deleted and the chat is cleared. This can’t be undone.": "रूम हट जाएगा और चैट मिट जाएगी। इसे वापस नहीं किया जा सकता।",
  "1 received file isn’t saved yet: ": "1 मिली फ़ाइल अभी सेव नहीं हुई: ",
  "Keep session": "सेशन जारी रखें",
  "End for everyone": "सबके लिए खत्म करें",
  "End for both": "दोनों के लिए खत्म करें",
  "Open ShareHat": "ShareHat खोलें",
  "On the device that has the thing. You get a private room with a code and a QR.": "उस डिवाइस पर जिसमें चीज़ है। आपको कोड और QR के साथ एक प्राइवेट रूम मिलेगा।",
  "Scan or type the code": "कोड स्कैन या टाइप करें",
  "Point the other device’s camera at the QR, type the six characters, or open the shared link.": "दूसरे डिवाइस का कैमरा QR पर रखें, छह अक्षर टाइप करें, या शेयर किया लिंक खोलें।",
  "Send, then end it": "भेजें, फिर खत्म करें",
  "Text and files stream device to device. End the session and the room is gone on both.": "टेक्स्ट और फ़ाइलें सीधे डिवाइस से डिवाइस जाती हैं। सेशन खत्म करते ही दोनों तरफ़ रूम मिट जाता है।",
  "How ShareHat works": "ShareHat कैसे काम करता है",
  "Two devices, one private room, nothing stored.": "दो डिवाइस, एक प्राइवेट रूम, कुछ भी सेव नहीं।",
  "Full guide and FAQ": "पूरी गाइड और FAQ",
  "Got it": "समझ गया",
  // Doodle and polls
  "Draw something and send it as a picture.": "कुछ बनाएँ और तस्वीर की तरह भेजें।",
  "Drawing area": "ड्रॉइंग की जगह",
  Colour: "रंग",
  Black: "काला",
  Purple: "बैंगनी",
  Blue: "नीला",
  Green: "हरा",
  Orange: "नारंगी",
  Red: "लाल",
  "Brush size": "ब्रश का साइज़",
  Thin: "पतला",
  Medium: "मध्यम",
  Thick: "मोटा",
  Undo: "पहले जैसा करें",
  Clear: "साफ़ करें",
  "Send doodle": "डूडल भेजें",
  "New poll": "नया पोल",
  "Everyone taps an answer. Results update live.": "सब एक जवाब पर टैप करें। नतीजे तुरंत बदलते हैं।",
  Question: "सवाल",
  "Where should we eat?": "कहाँ खाना खाएँ?",
  Options: "विकल्प",
  "Add option": "विकल्प जोड़ें",
  "Send poll": "पोल भेजें",
  "No votes yet": "अभी कोई वोट नहीं",
  "tap to vote": "वोट के लिए टैप करें",
  "Add a question and at least two options.": "एक सवाल और कम से कम दो विकल्प जोड़ें।",
  // Timer, errors
  "This room closes in 5 minutes": "यह रूम 5 मिनट में बंद होगा",
  "Save any files you need before it does.": "उससे पहले ज़रूरी फ़ाइलें सेव कर लें।",
  "ShareHat crashed": "ShareHat बंद हो गया",
  "Something went wrong": "कुछ गड़बड़ हो गई",
  "ShareHat hit an unexpected error. Reloading starts a fresh session; nothing was stored anywhere.": "ShareHat में अचानक गड़बड़ी हुई। रीलोड करने पर नया सेशन शुरू होगा; कहीं कुछ सेव नहीं हुआ था।",
  "Files send once a device is connected. Text you type is queued.": "डिवाइस कनेक्ट होने पर फ़ाइलें जाएँगी। टाइप किया टेक्स्ट कतार में है।",
  "Secrets send only while connected, so they’re never stored.": "सीक्रेट सिर्फ़ कनेक्ट रहते हुए जाते हैं, इसलिए कभी सेव नहीं होते।",
  "Files send once a device is connected. They’ll stay attached.": "डिवाइस कनेक्ट होने पर फ़ाइलें जाएँगी। तब तक जुड़ी रहेंगी।",
  "Files send once someone has joined.": "किसी के जुड़ने पर फ़ाइलें जाएँगी।",
}

type Rule = [RegExp, (m: RegExpMatchArray) => string]
const tr1 = (s: string) => translate(s) ?? s
const R: Rule[] = [
  [/^(.+) joined$/, (m) => `${m[1]} जुड़ गए`],
  [/^(.+) was removed$/, (m) => `${m[1]} को हटा दिया गया`],
  [/^(.+) left$/, (m) => `${m[1]} चले गए`],
  [/^(.+) lost connection$/, (m) => `${m[1]} का कनेक्शन टूट गया`],
  [/^You nudged everyone$/, () => "आपने सबको हिलाया"],
  [/^You nudged (.+)$/, (m) => `आपने ${m[1]} को हिलाया`],
  [/^(.+) nudged you$/, (m) => `${m[1]} ने आपको हिलाया`],
  [/^(.+) is connecting…$/, (m) => `${m[1]} कनेक्ट हो रहे हैं…`],
  [/^(\d+) files? ready to send$/, (m) => `${m[1]} फ़ाइल भेजने के लिए तैयार`],
  [/^(\d+) files$/, (m) => `${m[1]} फ़ाइलें`],
  [/^(.+) is typing…$/, (m) => `${m[1]} टाइप कर रहे हैं…`],
  [/^(.+) is choosing a file…$/, (m) => `${m[1]} फ़ाइल चुन रहे हैं…`],
  [/^(.+) is dropping files…$/, (m) => `${m[1]} फ़ाइलें छोड़ रहे हैं…`],
  [/^is typing…$/, () => "टाइप कर रहे हैं…"],
  [/^(.+) is sending (.+)$/, (m) => `${m[1]} ${m[2]} भेज रहे हैं`],
  [/^sending (.+)$/, (m) => `${m[1]} भेज रहे हैं`],
  [/^choosing a file…$/, () => "फ़ाइल चुन रहे हैं…"],
  [/^dropping files…$/, () => "फ़ाइलें छोड़ रहे हैं…"],
  [/^You, (.+)$/, (m) => `आप, ${m[1]}`],
  [/^Nudge (.+)$/, (m) => `${m[1]} को हिलाएँ`],
  [/^Remove option (\d+)$/, (m) => `विकल्प ${m[1]} हटाएँ`],
  [/^Remove (.+)$/, (m) => `${m[1]} को हटाएँ`],
  [/^Remember (.+)\?$/, (m) => `${m[1]} को याद रखें?`],
  [/^Send (\d+) files?( and message)?$/, (m) => `${m[1]} फ़ाइल${m[2] ? " और मैसेज" : ""} भेजें`],
  [/^Zipping (.+)…$/, (m) => `${m[1]} ज़िप हो रहा है…`],
  [/^New message: ([\s\S]+)$/, (m) => `नया मैसेज: ${m[1]}`],
  [/^Receiving file: (.+)$/, (m) => `फ़ाइल आ रही है: ${m[1]}`],
  [/^New poll: (.+)$/, (m) => `नया पोल: ${m[1]}`],
  [/^Jump to latest, (\d+) new$/, (m) => `नवीनतम पर जाएँ, ${m[1]} नए`],
  [/^Code ([\d ]+)$/, (m) => `कोड ${m[1]}`],
  [/^Pairing code (.+)$/, (m) => `पेयरिंग कोड ${m[1]}`],
  [/^(\S+ [KMGT]?B) of (\S+ [KMGT]?B)$/, (m) => `${m[2]} में से ${m[1]}`],
  [/^(\d+) s left$/, (m) => `${m[1]} से. बाकी`],
  [/^(\d+) min left$/, (m) => `${m[1]} मिनट बाकी`],
  [/^(\d+) of (\d+) done$/, (m) => `${m[2]} में से ${m[1]} पूरे`],
  [/^(\d+) of (\d+) voted$/, (m) => `${m[2]} में से ${m[1]} ने वोट किया`],
  [/^(\d+) of (\d+)$/, (m) => `${m[2]} में से ${m[1]}`],
  [/^(\d+) s$/, (m) => `${m[1]} से.`],
  [/^1 min$/, () => "1 मिनट"],
  [/^Sent to (\d+)$/, (m) => `${m[1]} को भेजा`],
  [/^Paused at (\d+)%$/, (m) => `${m[1]}% पर रुका`],
  [/^Stopped at (\d+)%$/, (m) => `${m[1]}% पर रुक गया`],
  [/^Open (.+)$/, (m) => `${m[1]} खोलें`],
  [/^Cancel sending (.+)$/, (m) => `${m[1]} भेजना रद्द करें`],
  [/^disappears in (\d+) s$/, (m) => `${m[1]} से. में गायब होगा`],
  [/^disappears (.+) after they open it$/, (m) => `खोलने के ${tr1(m[1])} बाद गायब होगा`],
  [/^Secret from (.+)$/, (m) => `${m[1]} का सीक्रेट`],
  [/^React (\S+)$/, (m) => `${m[1]} प्रतिक्रिया दें`],
  [/^(\S+) reactions?(, yours\. Tap to remove)?$/, (m) => `${m[1]} प्रतिक्रिया${m[2] ? ", आपकी। हटाने के लिए टैप करें" : ""}`],
  [/^Photo (\d+) of (\d+): (.+)$/, (m) => `फ़ोटो ${m[1]}/${m[2]}: ${m[3]}`],
  [/^(\d+) received files aren’t saved yet: $/, (m) => `${m[1]} मिली फ़ाइलें अभी सेव नहीं हुईं: `],
  [/^Play voice note, (.+)$/, (m) => `वॉइस नोट चलाएँ, ${m[1]}`],
  [/^Recording voice note, (.+)$/, (m) => `वॉइस नोट रिकॉर्ड हो रहा है, ${m[1]}`],
  [/^Option (\d+)$/, (m) => `विकल्प ${m[1]}`],
  [/^Poll: ([\s\S]+)$/, (m) => `पोल: ${m[1]}`],
  [/^([\s\S]+), (\d+) votes?$/, (m) => `${m[1]}, ${m[2]} वोट`],
  [/^Connect to (.+)$/, (m) => `${m[1]} से कनेक्ट करें`],
  [/^Forget (.+)$/, (m) => `${m[1]} को भूल जाएँ`],
  [/^(Edge|Opera|Firefox|Chrome|Safari|Browser|Samsung Internet)( extension)? on (\w+)$/, (m) => `${m[3]} पर ${m[1]}${m[2] ? " एक्सटेंशन" : ""}`],
  [/^(.+) is (\S+ [KMGT]?B)\. The limit is 2 GB per file\.$/, (m) => `${m[1]} ${m[2]} की है। हर फ़ाइल की सीमा 2 GB है।`],
  [/^\((\d+)\) New in ShareHat$/, (m) => `(${m[1]}) ShareHat में नया`],
  [/^Share this code with up to (\d+) more (person|people)\.$/, (m) => `यह कोड ${m[1]} और लोगों के साथ शेयर करें।`],
  [/^You haven’t saved (this file|these files) yet\. (?:It’s|They’re) only in this tab and will be gone when you start a new session\.$/, (m) => `आपने ${m[1] === "this file" ? "यह फ़ाइल" : "ये फ़ाइलें"} अभी सेव नहीं की। ये सिर्फ़ इस टैब में हैं और नया सेशन शुरू करते ही मिट जाएँगी।`],
  [/^Notifications (alt\+\w)$/, (m) => `नोटिफ़िकेशन ${m[1]}`],
  [/^(.+) wants to join$/, (m) => `${m[1]} जुड़ना चाहते हैं`],
  [/^They’ll see (.+) asking to join\.$/, (m) => `उन्हें दिखेगा कि ${m[1]} जुड़ना चाहते हैं।`],
  [/^\. Only allow it if it’s you or someone you’re expecting\.$/, () => '। तभी अनुमति दें जब यह आप हों या कोई जिसका आप इंतज़ार कर रहे हों।'],
  [/^(\d+) left$/, (m) => `${m[1]} बाकी`],
]

/** Translate one UI string (keeps surrounding spaces); null when there's nothing to translate. */
export function translate(raw: string): string | null {
  const m = /^(\s*)([\s\S]*?)(\s*)$/.exec(raw)!
  const core = m[2]
  if (!core || !/[A-Za-z]/.test(core)) return null
  let out: string | null = D[core] ?? null
  if (out === null) {
    for (const [re, f] of R) {
      const hit = core.match(re)
      if (hit) {
        out = f(hit)
        break
      }
    }
  }
  // "Received · 28.6 MB · 12:13 AM": translate each part.
  if (out === null && core.includes(" · ")) {
    const parts = core.split(" · ")
    const done = parts.map((p) => translate(p))
    if (done.some((x) => x !== null)) out = parts.map((p, i) => done[i] ?? p).join(" · ")
  }
  return out === null ? null : m[1] + out + m[3]
}

// ───────────────────────────── Live translator ─────────────────────────────
const ATTRS = ["aria-label", "placeholder", "title", "aria-description"]
const textOrig = new Map<Text, { en: string; hi: string }>()
const attrOrig = new Map<Element, Record<string, { en: string; hi: string }>>()
let observer: MutationObserver | null = null

const skip = (el: Element | null) => !!el?.closest('[translate="no"], script, style, code, [contenteditable="true"]')

function doText(n: Text) {
  if (skip(n.parentElement)) return
  const cur = n.nodeValue ?? ""
  const known = textOrig.get(n)
  if (known && cur === known.hi) return
  const hi = translate(cur)
  if (hi === null) return void (known && textOrig.delete(n))
  if (textOrig.size > 4000) for (const k of textOrig.keys()) if (!k.isConnected) textOrig.delete(k)
  textOrig.set(n, { en: cur, hi })
  n.nodeValue = hi
}
function doAttr(el: Element, a: string) {
  if (skip(el)) return
  const cur = el.getAttribute(a)
  if (cur === null) return
  const rec = attrOrig.get(el) ?? {}
  if (rec[a] && cur === rec[a].hi) return
  const hi = translate(cur)
  if (hi === null) return
  rec[a] = { en: cur, hi }
  attrOrig.set(el, rec)
  el.setAttribute(a, hi)
}
function walk(root: Node) {
  if (root.nodeType === 3) return doText(root as Text)
  if (root.nodeType !== 1 && root.nodeType !== 9 && root.nodeType !== 11) return
  if (root.nodeType === 1) for (const a of ATTRS) if ((root as Element).hasAttribute(a)) doAttr(root as Element, a)
  const tw = document.createTreeWalker(root, NodeFilter.SHOW_TEXT | NodeFilter.SHOW_ELEMENT)
  for (let n = tw.nextNode(); n; n = tw.nextNode()) {
    if (n.nodeType === 3) doText(n as Text)
    else for (const a of ATTRS) if ((n as Element).hasAttribute(a)) doAttr(n as Element, a)
  }
}

export function startTranslating() {
  if (observer || typeof document === "undefined") return
  document.documentElement.lang = "hi"
  walk(document.documentElement)
  observer = new MutationObserver((list) => {
    for (const m of list) {
      if (m.type === "characterData") doText(m.target as Text)
      else if (m.type === "attributes" && m.attributeName) doAttr(m.target as Element, m.attributeName)
      else m.addedNodes.forEach(walk)
    }
  })
  observer.observe(document.documentElement, { subtree: true, childList: true, characterData: true, attributes: true, attributeFilter: ATTRS })
}

export function stopTranslating() {
  observer?.disconnect()
  observer = null
  if (typeof document === "undefined") return
  document.documentElement.lang = "en"
  for (const [n, v] of textOrig) if (n.isConnected && n.nodeValue === v.hi) n.nodeValue = v.en
  for (const [el, rec] of attrOrig) for (const [a, v] of Object.entries(rec)) if (el.isConnected && el.getAttribute(a) === v.hi) el.setAttribute(a, v.en)
  textOrig.clear()
  attrOrig.clear()
}
