@tenkus47 this is the updated proposal for the Paritta page and chant flow (\*\*version B\*\*, revised). It replaces the earlier version of this comment, and it is meant to replace sections B4, B5 and D of the description above. Sections A, C and E are unchanged.
https://raw.githubusercontent.com/WeBuddhist/WeBuddhist-PlanView/c0ed1e2c9576661d36d60b49a803c8870e3589a9/documentation/design/itcc-live/version-b/overview.jpg
\#\# Flow in short
1\. On the Paritta page\, people tap request cards to select the ones they want to chant for\.
2\. A "Chant for N requests" bar appears\. Tapping it opens the list of parittas\.
3\. Picking a paritta opens the player at the bottom of the screen\, with the selected requests above it\.
4\. Icons under the player switch between the requests and a chant\-along text view\.
\#\# Intentions
Six intentions replace the earlier list of five (section B3 of the description). They use the terms common across Theravada countries, in this order:
\| \# \| Intention \| Covers \| Hint shown in the text box \| Colour in the mock \|
\|\-\-\-\|\-\-\-\|\-\-\-\|\-\-\-\|\-\-\-\|
\| 1 \| \*\*Metta\*\* \| Good wishes for all beings\. Also the default when nothing else fits\. \| A good wish for all beings… \| \*\*Red\*\* \(decided\) \|
\| 2 \| \*\*Health\*\* \| Illness\, surgery\, recovery \| For an illness\, surgery or recovery… \| Green \|
\| 3 \| \*\*Protection\*\* \| Travel\, danger\, fear \| For travel\, danger or fear… \| Blue \|
\| 4 \| \*\*Prosperity\*\* \| Work\, business\, studies\, exams \| For work\, business\, studies or exams… \| Yellow \|
\| 5 \| \*\*Blessings\*\* \| New home\, wedding\, birth\, birthday \| For a new home\, wedding\, birth or birthday… \| Orange \|
\| 6 \| \*\*Deceased\*\* \| For relatives who have passed away \| For a relative who has passed away… \| White / grey \|
\- The picker shows all six circles on one row\, Metta first\, with only the label under each circle\.
\- \*\*The hint goes inside the text input box\, as its placeholder\.\*\* Selecting an intention changes the placeholder to that intention's hint \(see the table\)\. With the composer collapsed\, the box shows the general "Share a Paritta request…"\. The hint wording is a draft\.
\- The order\, labels and "Covers" text are decided\. The \*\*colours are a proposal\*\*\.
\- Labels need a native\-speaker check in each interface language \(Thai\, Marathi\, Hindi\, Burmese\)\.
\- Each intention has matching parittas\, which can later be used to suggest a chant for the selected requests: Metta → Karaṇīya Mettā; Health → Bojjhaṅga\, Ratana; Protection → Khandha\, Mora\, Dhajagga\, Āṭānāṭiya; Prosperity → Maṅgala\, Jayamaṅgala Gāthā; Blessings → Maṅgala\, Aṅgulimāla; Deceased → to be chosen by the ITCC monks\.
\#\#\# Hint text for the input box \(for implementation\)
When the composer is open, the text input's placeholder is the hint of the selected intention. Metta is selected by default. English source strings:
\`\`\`json
{
 "composer\_collapsed\_placeholder": "Share a Paritta request…",
 "intentions": [
 { "key": "metta", "label": "Metta", "hint": "A good wish for all beings…" },
 { "key": "health", "label": "Health", "hint": "For an illness, surgery or recovery…" },
 { "key": "protection", "label": "Protection", "hint": "For travel, danger or fear…" },
 { "key": "prosperity", "label": "Prosperity", "hint": "For work, business, studies or exams…" },
 { "key": "blessings", "label": "Blessings", "hint": "For a new home, wedding, birth or birthday…" },
 { "key": "deceased", "label": "Deceased", "hint": "For a relative who has passed away…" }
 ]
}
\`\`\`
\- The array order is the display order\.
\- The placeholder disappears as soon as the person types\, like any placeholder\. Changing the intention while the box is empty swaps the hint\.
\- Labels and hints need translating for each interface language \(Thai\, Marathi\, Hindi\, Burmese\)\. The English hint wording is a draft and may be edited\.
\- The keys are suggestions; use whatever fits the existing intention field in the backend\.
\#\# Paritta page
https://raw.githubusercontent.com/WeBuddhist/WeBuddhist-PlanView/c0ed1e2c9576661d36d60b49a803c8870e3589a9/documentation/design/itcc-live/version-b/2-paritta.jpg
https://raw.githubusercontent.com/WeBuddhist/WeBuddhist-PlanView/c0ed1e2c9576661d36d60b49a803c8870e3589a9/documentation/design/itcc-live/version-b/2b-paritta-composer-open.jpg
0\. \*\*The composer is collapsed by default\*\* to a small one\-line text box \("Share a Paritta request…"\)\. Tapping it opens the full composer: the text box\, the intention colour picker\, the character counter and the Post button \(second screenshot\)\.
1\. Rename "Blessing requests" to \*\*"Paritta requests"\*\*\, including the input placeholder \("Share a Paritta request…"\)\.
2\. \*\*Tapping anywhere on a request card selects or unselects it\*\* for chanting\. The joined\-hands button and "more" are separate taps and do not toggle selection\.
3\. Each card has a \*\*small round checkbox in the bottom\-left corner\*\*\, with a clearly visible border and no label\. Empty when unselected\, ticked when selected\.
4\. \*\*Selected cards have an on state:\*\* the card fills with a \*\*light gradient in the colour of the request's intention\*\* \(see the Intentions table above\)\. Text stays dark\. Unselected cards stay white\.
5\. Each card has the \*\*joined\-hands icon in the bottom\-right corner\, icon only\, no text\*\*\. Tapping it offers the short prayer: "Sādhu\! Sādhu\! Sādhu\!" comes out of the icon as a short overlay animation and fades away\.
6\. When one or more cards are selected\, a \*\*long "Chant for N requests" card\*\* appears above the bottom bar\. Tapping it opens "Select a Paritta"\.
7\. No emoji anywhere; use the line icon for joined hands\.
\#\# Suggestion: subtle gradients for selected cards
This is a suggestion for how to build the on state of request cards (requirement 4 and the player rows), based on a prayer app we used as reference. It is guidance, not a fixed spec.
https://raw.githubusercontent.com/WeBuddhist/WeBuddhist-PlanView/c0ed1e2c9576661d36d60b49a803c8870e3589a9/documentation/design/itcc-live/version-b/gradient-suggestions.jpg
\*\*What makes the reference gradients feel subtle\*\*
\- Each card stays in \*\*one colour family\*\*\. The two ends differ by a small hue shift \(plum to coral\) or only in lightness \(deep green to lighter green\)\.
\- \*\*Two stops\, no hard middle band\.\*\* The change is spread across the whole card\.
\- \*\*The angle varies\*\* a little from card to card\, so a list of selected cards does not look striped\.
\- Large corner radius\, and a very faint grain over the colour\.
Colours sampled from the reference, for comparison only (they are darker than ours and use white text):
\`\`\`css
/\* Plum to coral \*/ background: linear-gradient(100deg,#ae679d 0%,#cb746b 100%);
/\* Deep to light green \*/ background: linear-gradient(60deg,#468069 0%,#5f9e72 100%);
/\* Dark purple to mauve \*/ background: linear-gradient(200deg,#614588 0%,#9a6daa 100%);
/\* Indigo to violet \*/ background: linear-gradient(80deg,#4c36aa 0%,#8769d9 100%);
\`\`\`
\*\*Applied to our six intentions (the values used in the mocks)\*\*
Ours are light versions of the same idea, so the text stays dark:
\`\`\`css
.request-card--selected.intention-metta { background: linear-gradient(115deg,#fbe1dc 0%,#f9d2cd 55%,#f6c3c1 100%); }
.request-card--selected.intention-health { background: linear-gradient(115deg,#def4e4 0%,#d0eedb 55%,#c6e9d8 100%); }
.request-card--selected.intention-protection { background: linear-gradient(115deg,#d6e4fb 0%,#e1e6fd 55%,#e9e1fa 100%); }
.request-card--selected.intention-prosperity { background: linear-gradient(115deg,#fdf3cf 0%,#fdeab5 55%,#fbdf9f 100%); }
.request-card--selected.intention-blessings { background: linear-gradient(115deg,#fde9d6 0%,#fbdcc0 55%,#f9cfa6 100%); }
.request-card--selected.intention-deceased { background: linear-gradient(115deg,#f4f2ef 0%,#eceae6 55%,#e2dfda 100%); }
\`\`\`
\- Feel free to tune the values\. What matters is the approach: one colour family per intention\, a gentle drift\, readable dark text\.
\- Metta is red \(decided\)\. The other five colours are still a proposal\.
\- Unselected cards stay white\.
\#\# Select a Paritta
&lt;img src="\`\`\`\`\`\` https://raw.githubusercontent.com/WeBuddhist/WeBuddhist-PlanView/c0ed1e2c9576661d36d60b49a803c8870e3589a9/documentation/design/itcc-live/version-b/3-select-a-paritta.jpg" \`\`\`\`\`\` width="320">
8\. List of parittas with purpose and length\, plus search\. Selecting one starts the player\.
\#\# Player with requests
https://raw.githubusercontent.com/WeBuddhist/WeBuddhist-PlanView/c0ed1e2c9576661d36d60b49a803c8870e3589a9/documentation/design/itcc-live/version-b/4-player-with-requests.jpg
9\. The \*\*player is at the bottom\*\* of the screen: sutta title\, "for N requests"\, progress bar with elapsed and remaining time\, and back / pause / forward controls\.
10\. Under the controls\, a row of \*\*three icons\*\*: \*\*book\*\* \(text view\) on the left\, \*\*joined hands\*\* \(requests view\) in the middle\, \*\*share\*\* on the right\. The icon for the current view sits in a dark circle\.
11\. Above the player\, the \*\*selected requests\*\* are listed as compact one\-line rows\, each in its \*\*intention\-coloured gradient\*\*\, with "Add your own request" as the first row\.
11a. \*\*Tapping a request row expands it; tapping again collapses it.\*\* Expanded, it shows the full text, intention, time and the joined-hands (Sādhu) button. Rows are collapsed by default so people have an overview of all the requests while they chant.
\#\# Chant\-along text
https://raw.githubusercontent.com/WeBuddhist/WeBuddhist-PlanView/c0ed1e2c9576661d36d60b49a803c8870e3589a9/documentation/design/itcc-live/version-b/5-chant-along-text.jpg
12\. Tapping the book icon swaps the request rows for a lyrics\-style view of the sutta: large lines\, the current line highlighted\, the rest greyed\.
13\. The player and icon row stay exactly where they are\. Tapping the joined hands returns to the requests\.
\#\# Other screens \(unchanged\)
 https://raw.githubusercontent.com/WeBuddhist/WeBuddhist-PlanView/c0ed1e2c9576661d36d60b49a803c8870e3589a9/documentation/design/itcc-live/version-b/1-live.jpg
https://raw.githubusercontent.com/WeBuddhist/WeBuddhist-PlanView/c0ed1e2c9576661d36d60b49a803c8870e3589a9/documentation/design/itcc-live/version-b/6-join-the-space.jpg
\#\# General
\- \*\*Old intentions in the data:\*\* existing requests tagged "Abundance" should be shown as \*\*Prosperity\*\*\. Requests with no intention should be shown as \*\*Metta\*\*\. Confirm the mapping for any other old intentions in the data\.
\- The whole mock is in \*\*light mode\*\*\. Only the bottom bar stays dark brown\.
\#\# Still open
\- Should the "Chant for" bar be visible before anything is selected \(muted\, "Select requests to chant for"\)\, or appear only after the first selection as mocked?
\- Should a Sādhu count be shown next to the joined\-hands icon?
\- Text view is Pali only in the mock; no translation line\.
\- Selecting several parittas to chant one after the other is under discussion and not in these mocks\.
\#\# Placeholders in the mocks
The ITCC logo is enlarged from a screenshot. Five of the six requests in the player, the third request on the Paritta page, the "Metta" tag on the first request, the announcement post, sutta durations, lettered sutta tiles and text-only store buttons are all stand-ins.
\-\-\-
\_Generated by \[Claude Code\]\(https://claude\.ai/code\)\_