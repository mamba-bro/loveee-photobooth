# 🍂 loveee.lol — October Long-Distance Photobooth

> *"Because being cities or oceans apart shouldn’t stop you from squeezing into a vintage photobooth together."*

**Live Website:** [https://loveee.lol](https://loveee.lol)

**loveee.lol** is an interactive, asynchronous virtual photobooth built for long-distance couples. One partner steps into the booth and records 5 poses, seals a secret love note, and generates a unique **Secret Code** link. When their partner opens the link across the world, Partner 1's 5 poses appear right beside Partner 2's live camera so they can complete half-hearts, react to each other, customize the film strip in the darkroom studio, and receive the developed high-resolution photo strip & sealed letters straight inside both of their Gmails.

---

## ✨ Key Features

- **📸 Side-by-Side 5-Pose Matching Booth:** Partner 2 sees Partner 1's exact pose right beside their live camera feed at matching aspect ratios to align hands, half-hearts, and expressions across any device (PC, laptop, tablet, or mobile).
- **🎵 Synced Autumn Soundtrack & Floating Lyrics:** Continuous background playback of *"we fell in love in october"* with real-time timestamp-synced lyrics floating like vintage film subtitles.
- **🔐 Gmail 6-Digit OTP Verification & Secret Code Linking:** Both partners verify their Gmail via an automated 6-digit One-Time Password. Sessions are stored as structured JSON records linked by a unique Secret Code (`OCT-XXXX`) so no two couples' photos ever get mixed up.
- **💌 Secret Sealed Letters (Revealed Only in Gmail):** Each partner writes a private note after finishing their 5 poses. Neither note is shown on the website—both are unsealed together inside the developed darkroom Gmail delivery.
- **🎞️ Darkroom Customization Studio:** Live HTML5 Canvas rendering allowing the completing partner to switch between 5 vintage photographic filters (*Original Warm, Classic Greyish B&W, October Vintage Sepia, Soft Rosewood, 90s Film Contrast*), 4 border stocks, city-to-city distance stamps, and a custom bottom inscription.
- **♻️ OTP-Protected Photo Recovery & Server-Side Admin Portal:** Users who lose their email can verify via OTP to automatically re-send all previous photobooth strips tied to their Gmail. Includes a zero-frontend-password Admin Portal guarded by server-side Admin OTP.

---

## 🗂️ Project Structure

```text
loveee-photobooth/
├── index.html     # Single-Page Application views (Story Guide, OTP Auth, 5-Pose Booth, Darkroom Studio & Modals)
├── style.css      # Editorial October autumn design system, animations & responsive layout
├── app.js         # Webcam capture engine, synced lyrics timer, HTML5 Canvas strip merger & API client
├── october.mp3    # Background soundtrack file
└── README.md      # Project documentation


💛 A Small Note from the Creator
"my long distance ended pretty badly but i wish the best for you both i hope you all can meetup and then go to an actual photobooth but let this one suffice until then!!"
