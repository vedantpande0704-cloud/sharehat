"""Builds the three new blog guides from one template, matching public/blog/iphone-to-windows.html.

Run: python3 scripts/guides/build-guides.py  (writes public/blog/<slug>.html)
"""
import html
import json
from pathlib import Path

ROOT = Path(__file__).resolve().parents[2]
SITE = "https://sharehat.in"
DATE = "2026-12-20"
DATE_HUMAN = "20 December 2026"

FAQ_COMMON = [
    ("Do I need to install anything?", "No. ShareHat runs in the browser on both devices. There is no app and no account."),
    ("How big can the file be?", "Up to 2 GB per file. You can send several files, or a whole folder, in one go."),
    ("Is it private?", "Files are encrypted in transit and go directly between the two devices when the network allows. If a direct link isn't possible they pass through a relay server, still encrypted. ShareHat doesn't store your files, and the room closes after 30 minutes."),
    ("Do both devices need to be on the same Wi-Fi?", "No. Both need internet, but they can be on different networks, for example phone data and office Wi-Fi."),
]

GUIDES = [
    {
        "slug": "android-to-iphone",
        "title": "Send files from Android to iPhone without an app | ShareHat",
        "description": "Quick Share works with AirDrop on some new phones. For every other Android phone, here is how to send photos and files to an iPhone in the browser.",
        "headline": "How to send files from Android to iPhone without an app",
        "og_description": "Quick Share and AirDrop now talk on some phones. For everything else, the browser works on any Android and any iPhone.",
        "read": "5 min read",
        "image": "/blog/img/android-send.jpg",
        "lede": "For years, Android and iPhone simply couldn't share files directly. That's starting to change on a few new Android phones, but most phones in people's hands still can't. Here's what works today, and when to use each option.",
        "short": "if your Android phone supports Quick Share with AirDrop, use that. If it doesn't, open <a href=\"/app?utm_source=blog&utm_campaign=android-to-iphone\">sharehat.in</a> on both phones, type the code from the iPhone into the Android phone, and send.",
        "compare": {
            "cols": ["Quick Share to AirDrop", "Google Drive or Photos", "Browser (ShareHat)"],
            "rows": [
                ("Works on", "A list of recent Android phones only", "Any phone with the app and an account", "Any Android and any iPhone with a browser"),
                ("Install or sign in?", "No, it's built in on supported phones", "Yes, an app and a Google account", "No"),
                ("Both phones nearby?", "Yes, within Bluetooth range", "No", "No, they can be anywhere with internet"),
                ("Best for", "Two phones side by side, if yours is supported", "Photos you want to keep in the cloud", "Any file, right now, on any phone"),
            ],
        },
        "sections": """
<h2>First: can your phone use Quick Share with AirDrop?</h2>
<p>In November 2025 Google made Quick Share work with Apple's AirDrop, starting with the Pixel 10. It has since spread to some recent Samsung Galaxy, OnePlus, OPPO, vivo, Xiaomi and HONOR models. Google keeps the up-to-date list on its <a href="https://www.android.com/quick-share/with-iphone/" rel="noopener">Quick Share with iPhone</a> page.</p>
<p>If your phone is on that list:</p>
<ol>
<li>On the iPhone, open Control Center, press and hold the network controls, tap <strong>AirDrop</strong> and choose <strong>Everyone for 10 minutes</strong>.</li>
<li>On the Android phone, open the photo or file, tap <strong>Share</strong>, then <strong>Quick Share</strong>, and pick the iPhone.</li>
<li>Accept the AirDrop prompt on the iPhone.</li>
</ol>
<p>If your phone isn't on the list, which is still most Android phones, read on.</p>

<h2>Option 1: Send a file in the browser (any phone)</h2>
<p>This works on any Android phone and any iPhone, and the two don't need to be on the same Wi-Fi.</p>

<h3>1. Open sharehat.in on the iPhone</h3>
<p>Use Safari. The page shows a 6-character code.</p>
<figure class="phone"><img src="/blog/img/iphone-code.jpg" alt="ShareHat on an iPhone showing a 6-character code" width="780" height="1328" loading="lazy"><figcaption>The iPhone shows a code. It changes every time, and the room closes after 30 minutes.</figcaption></figure>

<h3>2. Open sharehat.in on the Android phone and type the code</h3>
<p>In Chrome, go to sharehat.in and type the code under <em>Have a code from another device?</em>. It connects as soon as the sixth character goes in.</p>
<figure class="phone"><img src="/blog/img/android-join.jpg" alt="ShareHat on an Android phone with the code being typed in" width="780" height="1328" loading="lazy"><figcaption>Type the code from the iPhone.</figcaption></figure>

<h3>3. Pick the file and send</h3>
<p>Tap the paperclip, choose your photos or files, then tap send. You can pick several at once.</p>
<figure class="phone"><img src="/blog/img/android-send.jpg" alt="The Android phone with a photo attached, ready to send" width="780" height="1328" loading="lazy"><figcaption>The photo is attached. Tap the arrow to send it.</figcaption></figure>

<h3>4. Save it on the iPhone</h3>
<p>The file appears in the chat on the iPhone. Tap <strong>Save</strong> to put it in Photos or the Files app.</p>
<figure class="phone"><img src="/blog/img/iphone-received.jpg" alt="The iPhone showing the received photo in the chat" width="780" height="1328" loading="lazy"><figcaption>Received on the iPhone.</figcaption></figure>

<div class="card"><strong>Good to know</strong>
<ul>
<li>Files are encrypted in transit and go directly between your phones when the network allows. If not, they pass through a relay, still encrypted. Nothing is stored on ShareHat's servers.</li>
<li>Files only live in the open tab, so save them before you end the session.</li>
<li>Either phone can send once you're connected, so this works from iPhone to Android too.</li>
</ul></div>

<h2>Option 2: Google Drive or Google Photos</h2>
<p>Good if you want the photos kept in the cloud anyway.</p>
<ol>
<li>On Android, upload the files to Google Drive, or let Google Photos back them up.</li>
<li>On the iPhone, install Google Drive or Google Photos and sign in with the same Google account.</li>
<li>Download the files you need.</li>
</ol>
<p>The catch: it needs an app and a sign-in on the iPhone, and big videos take a while to upload and download again.</p>

<h2>What about Bluetooth?</h2>
<p>An iPhone won't accept files sent from Android over ordinary Bluetooth, so pairing the two phones won't help. Apple's <strong>Move to iOS</strong> app copies photos and contacts, but only while you're setting up a new iPhone.</p>
""",
        "faq_extra": [("Can I send from iPhone to Android too?", "Yes. Once connected, either phone can send. On Android, received files go to your Downloads folder when you tap Save.")],
        "howto": [
            ("Open sharehat.in on the iPhone", "The page shows a 6-character code."),
            ("Open sharehat.in on the Android phone", "Type the code under 'Have a code from another device?'. It connects when the sixth character goes in."),
            ("Pick the file and send", "Tap the paperclip, choose photos or files, and tap send."),
            ("Save it on the iPhone", "The file appears in the chat. Tap Save to keep it in Photos or Files."),
        ],
        "cta_text": "Open ShareHat on both phones. Connecting takes one code.",
    },
    {
        "slug": "phone-to-work-computer",
        "title": "Send files from phone to a work PC, no install | ShareHat",
        "description": "Get a file from your phone onto an office or library computer you can't install apps on: no USB, no email, no sign-in. Step by step, with screenshots.",
        "headline": "How to get a file from your phone onto a work or library computer",
        "og_description": "No USB, no email, no installing anything on a computer that isn't yours.",
        "read": "4 min read",
        "image": "/blog/img/work-pc-received.jpg",
        "lede": "You need a document, ticket or photo from your phone on a computer you don't own: the office PC, a library computer, a print shop. You probably can't install anything on it, and you'd rather not sign in to your email there. Here's how to get the file across anyway.",
        "short": "open <a href=\"/app?utm_source=blog&utm_campaign=phone-to-work-computer\">sharehat.in</a> on the computer and on your phone, type the code from the computer into your phone, and send. Nothing gets installed, and nothing stays behind when you close the tab.",
        "compare": {
            "cols": ["Email it to yourself", "Phone Link or Quick Share", "Browser (ShareHat)"],
            "rows": [
                ("Install anything on the PC?", "No", "Yes, an app on the phone, and usually on the PC too", "No"),
                ("Sign in on the PC?", "Yes, to your email", "Yes, a Microsoft or Google account", "No"),
                ("File size", "Usually about 25 MB", "Large files are fine", "Up to 2 GB per file"),
                ("Leaves a trace on the PC?", "Your logged-in mailbox, if you forget to sign out", "A linked account", "Only the file you save"),
            ],
        },
        "sections": """
<h2>Option 1: Send it in the browser (nothing to install)</h2>
<p>Every office and library computer has a web browser, and that's all this needs.</p>

<h3>1. Open sharehat.in on the computer</h3>
<p>Use whatever browser is there: Edge, Chrome or Firefox. The page shows a 6-character code and a QR code.</p>
<figure><img src="/blog/img/work-pc-code.jpg" alt="ShareHat on a Windows PC showing a 6-character code and a QR code" width="1280" height="800" loading="lazy"><figcaption>The computer shows a code. It changes every time, and the room closes after 30 minutes.</figcaption></figure>

<h3>2. Open sharehat.in on your phone and type the code</h3>
<p>Type the code under <em>Have a code from another device?</em>, or tap <strong>Scan QR</strong> and point your camera at the screen. Your phone can stay on mobile data; it doesn't need the office Wi-Fi.</p>

<h3>3. Pick the file and send</h3>
<p>Tap the paperclip, choose the file, and tap send.</p>
<figure class="phone"><img src="/blog/img/phone-pdf.jpg" alt="A phone with a PDF attached, ready to send" width="780" height="1328" loading="lazy"><figcaption>The PDF is attached. Tap the arrow to send it.</figcaption></figure>

<h3>4. Save it on the computer</h3>
<p>The file appears on the computer with a <strong>Save</strong> button. Click it, then open or print it from the Downloads folder.</p>
<figure><img src="/blog/img/work-pc-received.jpg" alt="ShareHat on the PC showing the received PDF with a Save button" width="1280" height="800" loading="lazy"><figcaption>Received on the PC. Click Save before closing the tab.</figcaption></figure>

<div class="card tip"><strong>Before you walk away:</strong> close the tab or click <strong>End session</strong>. The room also closes on its own after 30 minutes, and ShareHat doesn't keep a copy. The only thing left on the computer is the file you saved, so delete it from Downloads if the computer is shared.</div>

<h2>Option 2: Email it to yourself</h2>
<p>Fine for a small file if you don't mind signing in on that computer.</p>
<ol>
<li>Attach the file to an email to yourself on your phone.</li>
<li>Sign in to your email on the computer and download the attachment.</li>
<li>Sign out properly before you leave.</li>
</ol>
<p>The catch: most email services cap attachments at about 25 MB, and forgetting to sign out of your email on a shared computer is a real risk.</p>

<h2>Option 3: Phone Link (Windows) or Quick Share</h2>
<p>Good on your own computer, where you can set things up once.</p>
<ul>
<li><strong>Phone Link</strong> needs the Link to Windows app on your phone and a Microsoft account on both sides.</li>
<li><strong>Quick Share</strong> for Windows is a download from Google and works with Android phones.</li>
</ul>
<p>The catch: on a work or library computer you usually can't install apps, and you shouldn't link your personal accounts to it.</p>

<h2>What about a USB stick or cable?</h2>
<p>It works if you have the right cable, the computer has a free port, and the IT team allows it. Some workplaces block USB storage for security, and phones often ask you to approve file access each time.</p>
""",
        "faq_extra": [("Will it work if the office Wi-Fi blocks things?", "Usually, yes. The computer only needs to open sharehat.in, and your phone can use mobile data. If the network blocks direct connections, files go through a relay, still encrypted.")],
        "howto": [
            ("Open sharehat.in on the computer", "The page shows a 6-character code and a QR code."),
            ("Open sharehat.in on your phone", "Type the code or scan the QR code."),
            ("Pick the file and send", "Tap the paperclip, choose the file, and tap send."),
            ("Save it on the computer", "Click Save, then open or print it from Downloads. Close the tab when you're done."),
        ],
        "cta_text": "Open ShareHat on the computer and your phone. Connecting takes one code.",
    },
    {
        "slug": "mac-to-windows",
        "title": "Move files from Mac to Windows without setup | ShareHat",
        "description": "Three ways to move files between a Mac and a Windows PC: network file sharing, LocalSend, or a browser with nothing to set up. Honest trade-offs for each.",
        "headline": "How to move files from a Mac to a Windows PC",
        "og_description": "Network file sharing, LocalSend, or a browser with nothing to set up. Which one fits, and how to do each.",
        "read": "5 min read",
        "image": "/blog/img/windows-received.jpg",
        "lede": "AirDrop doesn't work with Windows, so moving files between a Mac and a PC takes a workaround. Which one is best depends on whether it's a one-off transfer or something you'll do every day.",
        "short": "for a one-off transfer, open <a href=\"/app?utm_source=blog&utm_campaign=mac-to-windows\">sharehat.in</a> on both computers, type the code from the PC into the Mac, and send. For regular transfers on the same network, set up file sharing or install LocalSend.",
        "compare": {
            "cols": ["Mac file sharing (SMB)", "LocalSend", "Browser (ShareHat)"],
            "rows": [
                ("Setup", "Settings on the Mac, plus the Mac's address and a password on the PC", "Install the app on both computers", "None"),
                ("Same network needed?", "Yes", "Yes", "No, any internet connection"),
                ("Best for", "Browsing Mac folders from the PC every day", "Frequent transfers at home or in the office", "A one-off transfer, or computers on different networks"),
                ("File size", "No practical limit", "No practical limit", "Up to 2 GB per file"),
            ],
        },
        "sections": """
<h2>Option 1: Send it in the browser (no setup)</h2>
<p>Quickest for a one-off transfer, and it works even when the two computers are on different networks.</p>

<h3>1. Open sharehat.in on the Windows PC</h3>
<p>Any browser works. The page shows a 6-character code and a QR code.</p>

<h3>2. Open sharehat.in on the Mac and type the code</h3>
<p>In Safari or Chrome, type the code under <em>Have a code from another device?</em>. It connects as soon as the sixth character goes in.</p>
<figure><img src="/blog/img/mac-join.jpg" alt="ShareHat on a Mac with the code from the PC being typed in" width="1280" height="800" loading="lazy"><figcaption>Type the code shown on the PC.</figcaption></figure>

<h3>3. Pick the files and send</h3>
<p>Click the paperclip, or drag files straight onto the window, then click send. To send a lot of small files at once, zip them first or send the whole folder.</p>
<figure><img src="/blog/img/mac-send.jpg" alt="The Mac with a zip file attached, ready to send" width="1280" height="800" loading="lazy"><figcaption>A zip file attached on the Mac.</figcaption></figure>

<h3>4. Save it on the PC</h3>
<p>The file appears on the PC with a <strong>Save</strong> button. Click it and the file goes to your Downloads folder.</p>
<figure><img src="/blog/img/windows-received.jpg" alt="ShareHat on the Windows PC showing the received zip file with a Save button" width="1280" height="800" loading="lazy"><figcaption>Received on the PC.</figcaption></figure>

<div class="card"><strong>Good to know</strong>
<ul>
<li>Files are encrypted in transit and go directly between the computers when the network allows. If not, they pass through a relay, still encrypted. Nothing is stored on ShareHat's servers.</li>
<li>Files only live in the open tab, so save them before you close it.</li>
<li>Either computer can send, so this works from Windows to Mac too.</li>
</ul></div>

<h2>Option 2: Turn on file sharing on the Mac (SMB)</h2>
<p>Good if the PC needs to open Mac folders regularly. Both computers must be on the same network.</p>
<ol>
<li>On the Mac, open <strong>System Settings</strong>, then <strong>General</strong>, then <strong>Sharing</strong>.</li>
<li>Click the info button next to <strong>File Sharing</strong> and turn File Sharing on.</li>
<li>Click <strong>Options</strong>, turn on <strong>Share files and folders using SMB</strong>, tick your user account under <em>Windows File Sharing</em>, enter your password and click OK.</li>
<li>Note the address shown under <em>File Sharing: On</em>. It looks like <code>smb://192.168.1.20</code>.</li>
<li>On the PC, open File Explorer and type that address in the bar as <code>\\\\192.168.1.20</code>, then sign in with your Mac user name and password.</li>
</ol>
<p>The catch: it takes a few minutes to set up, it only works on the same network, and Apple notes that passwords for Windows sharing may be stored less securely, so turn the account off when you're not using it.</p>

<h2>Option 3: LocalSend</h2>
<p>Good if you move files between the two computers often. LocalSend is a free, open-source app for Windows, macOS, Linux, Android and iOS.</p>
<ol>
<li>Install LocalSend on both computers from <a href="https://localsend.org/" rel="noopener">localsend.org</a>.</li>
<li>Open it on both. With both on the same Wi-Fi, they find each other.</li>
<li>Pick the files on the Mac, choose the PC, and accept on the PC.</li>
</ol>
<p>The catch: you need to install it on both, and both computers must be on the same local network.</p>

<h2>What about a USB drive?</h2>
<p>It works, but check the format first. Drives formatted as exFAT open on both Mac and Windows. NTFS drives are read-only on a Mac without extra software, and APFS or Mac OS Extended drives don't open on Windows at all.</p>
""",
        "faq_extra": [("Does this work from Windows to Mac too?", "Yes. Once connected, either computer can send, and files go to your Downloads folder when you click Save.")],
        "howto": [
            ("Open sharehat.in on the Windows PC", "The page shows a 6-character code and a QR code."),
            ("Open sharehat.in on the Mac", "Type the code under 'Have a code from another device?'. It connects when the sixth character goes in."),
            ("Pick the files and send", "Click the paperclip or drag files onto the window, then click send."),
            ("Save it on the PC", "Click Save and the file goes to Downloads."),
        ],
        "cta_text": "Open ShareHat on both computers. Connecting takes one code.",
    },
]


def page(g):
    url = f"{SITE}/blog/{g['slug']}"
    utm = f"/app?utm_source=blog&utm_campaign={g['slug']}"
    faq = FAQ_COMMON + g["faq_extra"]
    ld = {
        "@context": "https://schema.org",
        "@graph": [
            {
                "@type": "Article",
                "@id": f"{url}#article",
                "headline": g["headline"],
                "datePublished": DATE,
                "dateModified": DATE,
                "author": {"@type": "Organization", "@id": f"{SITE}/#org", "name": "ShareHat"},
                "publisher": {"@type": "Organization", "@id": f"{SITE}/#org", "name": "ShareHat", "logo": {"@type": "ImageObject", "url": f"{SITE}/logo/icon-512.png"}},
                "image": SITE + g["image"],
                "mainEntityOfPage": url,
                "isPartOf": {"@id": f"{SITE}/#site"},
            },
            {
                "@type": "BreadcrumbList",
                "itemListElement": [
                    {"@type": "ListItem", "position": 1, "name": "ShareHat", "item": f"{SITE}/"},
                    {"@type": "ListItem", "position": 2, "name": "Guides", "item": f"{SITE}/blog/"},
                    {"@type": "ListItem", "position": 3, "name": g["headline"], "item": url},
                ],
            },
            {"@type": "HowTo", "name": g["headline"].replace("How to ", "").capitalize(), "step": [{"@type": "HowToStep", "name": n, "text": t} for n, t in g["howto"]]},
            {"@type": "FAQPage", "mainEntity": [{"@type": "Question", "name": q, "acceptedAnswer": {"@type": "Answer", "text": a}} for q, a in faq]},
        ],
    }
    c = g["compare"]
    table = "<tr><th></th>" + "".join(f"<th>{html.escape(x)}</th>" for x in c["cols"]) + "</tr>\n"
    table += "\n".join("<tr>" + "".join(f"<td>{html.escape(x)}</td>" for x in row) + "</tr>" for row in c["rows"])
    faq_html = "\n".join(f"<h3>{html.escape(q)}</h3>\n<p>{html.escape(a)}</p>" for q, a in faq)
    e = html.escape
    return f"""<!doctype html>
<html lang="en">
<head>
<meta charset="utf-8">
<meta name="viewport" content="width=device-width, initial-scale=1">
<title>{e(g['title'])}</title>
<meta name="description" content="{e(g['description'])}">
<link rel="canonical" href="{url}">
<link rel="icon" type="image/svg+xml" href="/logo/logo.svg">
<meta property="og:type" content="article">
<meta property="og:title" content="{e(g['headline'])}">
<meta property="og:description" content="{e(g['og_description'])}">
<meta property="og:url" content="{url}">
<meta property="og:image" content="{SITE}{g['image']}">
<meta name="twitter:card" content="summary_large_image">
<link rel="stylesheet" href="/blog/blog.css">
<script type="application/ld+json">
{json.dumps(ld, ensure_ascii=False).replace('</', '<\\/')}
</script>
</head>
<body>
<nav class="nav"><a class="brand" href="/"><img src="/logo/logo.svg" alt="">ShareHat</a><a class="cta" href="{utm}">Open ShareHat</a></nav>
<main>
<div class="kicker">Guide</div>
<h1>{e(g['headline'])}</h1>
<p class="meta">Updated {DATE_HUMAN} · {g['read']}</p>
<p class="lede">{e(g['lede'])}</p>

<div class="card tip"><strong>Short answer:</strong> {g['short']}</div>

<h2>The options compared</h2>
<div class="tw"><table>
{table}
</table></div>
{g['sections'].strip()}

<h2>FAQ</h2>
{faq_html}

<h2>Try it now</h2>
<p>{e(g['cta_text'])}</p>
<a class="big-cta" href="{utm}">Open ShareHat</a>
</main>
<footer><a href="/blog/">More guides</a><a href="/about">About ShareHat</a><a href="/privacy">Privacy</a><span>Don't email yourself. Just hat it.</span></footer>
</body>
</html>
"""


if __name__ == "__main__":
    for g in GUIDES:
        out = ROOT / "public" / "blog" / f"{g['slug']}.html"
        out.write_text(page(g))
        print(f"{out.relative_to(ROOT)}  title={len(g['title'])}  description={len(g['description'])}")
