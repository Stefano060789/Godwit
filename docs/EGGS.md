# Godwit Eggs

An Egg is a reusable physical-to-digital touchpoint backed by a QR campaign.
Its stable `/qr/<token>` destination can continue to show the same customer
experience while the business changes the polls, information, and other items
attached to it.

The visitor language selector also translates inline poll questions and
configured choices into the selected language using the existing Google Cloud
Translation service. This does not translate business information cards or
earlier chat messages. Translation sends the published question and choices,
not the visitor's selections or free-text answer; votes retain their original
values. If translation is disabled or fails, the original text is shown with
a notice. Translations are held only in component memory. Set
`VITE_ENABLE_TRANSLATION=false` to disable these requests at build time.
Before or after an AI answer, an available, unfinished configured goal can be suggested
as an optional next step; a visitor can skip it. The first AI screen includes
the business welcome, a localized invitation, an optional configured goal
and a visible notice that messages go to Anthropic. Opening the Egg does not
send a chat message. A submitted question appears while the assistant responds;
if the request fails, it returns to the input for retry.

## Access methods

- **QR:** print or display the QR code from the dashboard. QR links include
  `?via=qr` so visits can be attributed to QR.
- **NFC:** program a compatible NFC tag with the Egg's NFC link (`?via=nfc`).
  Put a QR code or short instruction beside the tag as a fallback for phones
  that cannot read NFC.
- **Link:** copy the Egg link from its dashboard card to share it directly.
  The copied link uses the QR access URL, so its visits are attributed to QR.
- **Image recognition:** not included. An ordinary image cannot open a link
  through a standard camera without a QR pattern, NFC tag, or recognition
  technology.

Both access links point to the same stable Egg token. Changing its customer
experience does not require replacing the printed QR code or rewriting the NFC
tag. Scan/tap counts are stored separately from submitted feedback.

### Business branding

The workspace owner can set an HTTPS logo URL and colors under Business Data.
Website import suggests branding for the owner to review and apply; it does not
automatically save it. Visitor Eggs use poll branding first, then business
branding, then Godwit defaults. QR print artwork uses the business branding;
NFC tags still contain the Egg link, not an image.

The visitor-branding database migration is not production-ready until its local
RLS tests pass and it has been independently reviewed. Once approved, the
owner applies `supabase/20261211_workspace_branding.sql` to the Godwit Supabase
project before deploying the matching application. It creates two public
security-invoker RPCs and private helpers, without modifying existing data.
Keep `godwit_private` out of the Data API exposed schemas. To verify the
functions exist, run the following read-only query in the SQL editor:

```sql
select to_regprocedure('public.get_public_workspace_branding(text)'),
       to_regprocedure('public.get_public_workspace_branding_by_poll(bigint)');
```

Then redeploy and test an active Egg, a public poll, a disabled Egg and printed
artwork. Check access as an owner, editor and unrelated user. No SQL has been
applied by this change.

### Recognizing an existing Egg

Open **Recognize your Egg** in the Eggs page. Paste its QR or NFC link and press
**Recognize Egg**, scan its QR code with the camera, or press **Recognize with NFC**
on a compatible Web NFC phone/browser over HTTPS. NFC recognition only reads the
tag; it does not rewrite it. Hold the tag near the phone after granting permission.
Cancel or close the section to stop listening. Unsupported browsers show instructions
to tap the tag normally, copy the opened link, and paste it instead.
Every method uses the same account-authorized lookup; tags do not grant management
access to someone else's Egg. A recognized Egg shows its location/current poll and
the existing controls for changing or creating a poll.

### Visitor preview and QR printing

**See what visitors see** opens a staff preview with a persistent **Back to Godwit**
link returning to Eggs. Single-poll previews stay in the Egg page so the return
control is retained, including while loading or showing an error. Ordinary customer
scans have no dashboard controls. Preview access still requires a signed-in manager.
The return control also follows preview links to full polls and their thank-you page.

**Print preview** shows the proposed artwork beside its paper format, printed Egg
dimensions, and QR area in millimetres. On phones the controls stack above the artwork;
the print page includes its own mobile viewport and does not rely on the app header.
Choose a paper size in either preview or the print page, then use **Print / choose
printer**. Use 100% / actual-size printing with browser headers and footers disabled.
Dimensions include a four-module white QR quiet zone; printer scaling can change the
physical result. Paper formats include A3-A6, Letter, postcard, coaster, and ticket.

PNG downloads and print use the same minimal artwork: a large locally generated QR,
an Egg-shaped outline, a small Godwit logo, scan instruction, and website. There is
no campaign title, custom background, or business-logo overlay. Downloads are
1200 by 1440 pixels; printing uses the vector artwork at the displayed dimensions.
QR contents are not sent to an external QR image service for these exports.

## Creating an Egg

The public **Quick start** guide offers five business groups and a choice of
starting goals. Category selection is optional. Each goal shows setup, sharing,
and customer-result steps, then opens **Goal** in the dashboard. The selected
category and goal stay in the URL, including through sign-in.

In **Goal**, choose a business type and one or more targets, then enter the Egg's
name and location. **Create Egg** saves those details and opens the new Egg. Business
information is shared across the workspace, while each Egg has its own goal
and location. If shared information exists, this flow enables the assistant on
creation; otherwise add Business Data and enable it in the Egg's assistant
settings. The assistant combines the selected goals to guide relevant next steps.
Godwit also generates and attaches one goal-based poll and one text-response
customer action when the Egg is created. If generation or saving fails, the
creation reports the error and removes any partial setup.
Enquiries use a business-provided contact or booking link,
not a Godwit enquiry inbox. Email capture requires the relevant plan and explicit
consent. Any thank-you benefit must be independent of public reviews.
The **Customer benefits** area lets the business choose an optional voucher,
discount code, or HTTPS redemption link directly in Goal (Starter and above).
Godwit attaches it to the generated poll; no Create/Edit Poll setup is needed.
The business supplies the actual offer; AI must never invent a benefit.
A voucher or discount is offered only after a customer chooses to
share an email and consents to follow-up. Review links for Google, Tripadvisor,
or other platforms are configured in **Settings**; public reviews are optional
and cannot be exchanged for a reward. Creating an Egg with the reviews goal
automatically attaches the configured review links as neutral information cards.

The existing multi-step wizard remains under **Advanced setup**. Both QR and
NFC remain available for every Egg. **Configure NFC** provides a copyable URL
and phone-app instructions. Browsers supporting Web NFC can write a URL record
directly after the operator presses **Write tag**. This replaces existing tag
content; unsupported browsers use an NFC writer app instead.

## Dashboard and connections

The dashboard is a visual hub: **Business Data** and **Goal** on the left,
a central **Eggs** circle with QR, NFC, and link symbols, **Results** on the right, and
**Settings** below. The chosen page opens underneath. `/admin` opens Eggs;
legacy Overview links open Goal. Existing polls, actions, feedback, and
connection URLs remain supported. **More tools** lives inside Settings.
Egg cards omit the goal list; assigned goals remain available when editing an Egg.

**Business Data** holds notes, imported website snapshots, and Instagram and
Facebook links shared with every Egg. Only social links are saved; their
profile content and posts are not fetched or automatically updated. Add relevant
information as notes. Instagram and Facebook links copied
with sharing parameters are saved as clean profile links. Some websites deny
automated access; add their information as notes if importing is blocked.
Alternatively, ask the website owner to allow Godwit's importer, or save a
public page as HTML (up to 1 MB) and upload it with its HTTPS website address.
The readable text from that single page is saved as a snapshot, not kept in
sync; review it for accuracy and private information before uploading. Direct
website imports are also snapshots; remove and reimport a source to update it.
Managers can add or remove up to
eight shared sources. Data is stored in Supabase, not just browser storage.

**Results** summarizes private organizer messages by Egg, including the total
message count and the three most recent messages. Messages may include a
reply email only when the customer chose to provide one. Older messages load
directly inside each Egg's result card in pages of 20, using a manager-only
workspace-scoped cursor RPC. There is no link to a separate message inbox.
Poll counts, visit counts, and shared action
status are left to their detailed tools because they do not summarize what
customers are telling the business. AI conversation transcripts and
public-review conversion are not recorded in these results.

Apply `supabase/20261112_egg_message_history.sql` after the message-results
migration to enable inline older-message loading. Initial previews still work
without it; loading older messages reports an error rather than hiding a failure.

Each Egg prominently shows its name, location, target, and access tools.
Its expandable content settings list the default poll and poll items, plus the Actions linked through
the task-to-Egg relationship. Managers can add existing polls and Actions,
create a simple scan Action, or remove a poll item from that Egg. Removing an
item does not delete the poll or change an Egg's legacy default poll. To create
a poll without replacing that default, create it first and then add it to the
Egg. Open a poll for its existing edit and results controls; Action results,
response requirements and notification settings remain in the Action tool.
Information and reward counts reflect existing Egg items. The Egg setup wizard
continues to provide the existing information, review and reward setup.

The legacy default poll is a fallback: an Egg with item entries shows those
items instead, and an Egg with only Actions opens the Action portal first.
Add the default poll as an item if it should appear with other Egg items.
An Egg with one poll item can open the poll directly, so its Actions may not
be visible from that screen; the Action portal link is available separately.

## AI business assistant

Workspace managers can open an Egg's **AI business assistant** setup, import a
public HTTPS website, or add FAQ/business information manually. Review and
remove sources there; website content is imported as a snapshot and should be
re-imported when it changes. Each Egg can have up to eight additional sources, alongside the workspace's
eight shared sources. A goal-created Egg with shared sources enables AI at
creation; legacy Eggs retain their saved settings. Without any sources the
public assistant remains unavailable. Customers
see a disclosure that they are chatting with Claude and should not share
sensitive personal information. Managers can select the feedback topics shown
to customers (such as service, quality, and speed). The assistant can use these
topics along with the Egg's actual polls, information cards, and open tasks to
suggest where the customer can go next. Suggestions are matched against the
Egg's server-loaded options; the model cannot supply a destination URL.

An AI-only Egg can open directly into the assistant without requiring a poll
or information card. Dashboard previews show a non-interactive assistant
placeholder; they do not send chat messages or count customer visits.

Apply `supabase/20261109_multiple_egg_goals.sql` after the workspace business
data migration to store multiple goals per Egg. Existing single goals are
backfilled, and the legacy `goal_key` column remains synchronized for older
readers.

Claude is called only from `api/egg-ai.js`; add `CLAUDE_API_KEY` to the server
environment (never a `VITE_` variable). `CLAUDE_HAIKU_MODEL` can override the
default model `claude-haiku-4-5`. Each request includes a capped amount of
business context and at most four prior messages, and outputs are limited to
280 tokens. Database-enforced limits are five requests per Egg/session/day,
100 requests per Egg/day, 1,000 requests per workspace/month, and 5,000
requests across Godwit/day. Exhausting an allowance stops AI replies while
leaving the rest of the Egg and its contact options available. Failed provider
requests count against the allowance as a conservative spend safeguard.

Importing websites uses Godwit's public-site fetch safeguards and stores a
text snapshot in Supabase. The business is responsible for having permission
to provide its material. AI answers are generated from those sources and
instructed to admit uncertainty; they are not guaranteed correct. For real
customer use, disclose AI processing in the product's privacy information and
confirm the applicable provider/data-processing terms.

## Database migration

Apply `supabase/20261114_workspace_facebook_sources.sql` to enable saving
Facebook links. Existing sources and access policies remain unchanged.

Apply `supabase/20261123_allow_duplicate_poll_questions.sql` in the Supabase
SQL Editor so separate Eggs and businesses can use the same generated poll
question. This removes the legacy global question-uniqueness constraint without
changing existing polls, answers, or responses.

Apply `supabase/20261019_eggs_nfc_attribution.sql` and
`supabase/20261019_eggs_ai_assistant.sql` in the Supabase SQL Editor before
deploying these changes. Existing scan events are classified as `qr`; the
migration does not rewrite or remove them. Configure the server-side
`CLAUDE_API_KEY` first. Without the AI migration and key, AI will remain
unavailable; QR/NFC and non-AI Egg features continue to work.

For the visual dashboard and shared data, also apply
`supabase/20261108_workspace_business_data.sql` **before** deploying the
updated API. It adds `qr_campaigns.goal_key`, `business_type`, and the
manager-protected `workspace_ai_sources` table, and extends the existing
AI turn reservation to accept shared sources without changing usage limits.
The migration is additive; existing Eggs and their sources are preserved.
The public campaign function keeps its existing five-column return type,
including the portal title, message, and button label. If an earlier copy of
this migration failed with `42P13`, rerun the corrected full migration; do not
drop the public function separately.
