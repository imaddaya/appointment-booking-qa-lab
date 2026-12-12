# SlotDesk walkthrough

Open **http://127.0.0.1:5187**. You do not need to download a CSV or import anything. This is the appointment project. The separate QA address, 5188, is used by automated tests.

Use the generated demo password from the local `.env` file: copy the value after `DEMO_PASSWORD=`. All six demo accounts use it unless you have changed an account's password yourself. Keep it private. The sign-in screen also has Create a customer account for your own new account.

## Ten-minute walkthrough

Use the default demo accounts and note the booking reference as you go.

1. **Customer A:** book a 60-minute Device setup session with Maya on a future date. Open its details and reload; the reference and description should remain.
2. **Maya:** open the same reference and save joining instructions. Sign back in as A and check the update.
3. **Customer B:** check the same date/provider. A's occupied interval should be unavailable, and A's private details should be absent.
4. **Customer A:** reschedule to another available interval. The reference should stay the same. Open cancellation, dismiss it once, then confirm cancellation.
5. **Staff:** find the reference and inspect its history. Open Services & providers and Availability to inspect service durations, working windows, breaks and exceptions.

The sections below explain every step. Record an observed failure with its role, reference, exact steps, expected result, actual result and browser.

## First understand the business

Imagine a small support and design studio. **A and B are customers. Maya and Omar provide device support; Lina provides design consultations. Staff are the studio's coordinators.** Staff see A and B because they manage the studio's appointments. A cannot see B's booking details; providers see only work assigned to them.

The easiest first test uses the existing Device setup service and Maya. Their demo working hours already exist. The longer setup section below lets you create your own offering and provider afterward.

## 1. A books a useful session

1. In Email, choose **Customer A**. Paste the local password. Click **Sign in**.
   - Expect Book your next appointment, service/provider/session-length/date fields, and available times.
   - Times use the zone shown above the navigation. This is your display zone, not a restriction to Cairo.
2. Choose **Device setup**, **Maya Hassan**, then **60 minutes**.
   - Expect the available times to refresh. A 60-minute session cannot extend past a working window or overlap another appointment.
3. In **What is this appointment about?**, enter:
   “My Windows 11 laptop loses Wi-Fi every ten minutes after the latest update. My phone stays connected. Please check the network adapter and explain whether I need a driver fix or a repair.”
   - This is the information the provider uses to prepare. It is optional, up to 1,000 characters; leave out passwords/payment details.
4. Choose a date at least one day ahead and click a visible time.
   - Expect the summary to show your service, provider, actual start **and end**, duration, description and location/mode.
   - If no times appear, choose another date/provider or a shorter allowed duration. That is normal when the schedule cannot fit your request.
5. Click **Review appointment**.
   - Expect the summary's confirmation step. You have not reserved anything yet.
6. Click **Confirm booking** once.
   - Expect “Appointment #… confirmed” and My appointments. Write down the reference, date, start/end and provider.
   - Five appointments appear per page; the newest customer booking comes first.
7. Click **Appointment details** on that card.
   - Expect your description, where the session happens, joining instructions (initially none), and booking history.
   - Reference & UTC timestamps is a separate disclosure for technical identification. UTC identifies the same instant worldwide; your readable local time remains the primary display.
8. Reload the browser and click **My appointments**.
   - Expect the booking still to exist. It was saved in PostgreSQL, not just browser memory.

## 2. Maya prepares for A

1. Click **Sign out**. Choose **Maya · Provider** (`maya@example.test`), enter the password and click Sign in.
   - Expect **My schedule**, **Availability**, **Updates** and **Account**. You will not see staff catalog controls.
2. Find A's reference using **Search appointments**, or filter by its date. Open Appointment details.
   - Expect A's description and the session interval. Maya sees this because she is the assigned provider.
3. In **Joining instructions**, enter:
   “Have your laptop, charger and router model ready. We will first check the adapter driver and compare Wi-Fi with an Ethernet connection.”
   - Optionally add a real HTTPS meeting URL you control. Leave it blank for this test; SlotDesk does not host video calls.
4. Click **Save joining instructions**.
   - Expect an update confirmation. A gets an in-app update and can read the instructions in their details.
5. Sign out, return as A, click **Updates**, then My appointments → Appointment details.
   - Expect the provider's instructions and a timestamped history entry. Mark all as read clears your unread count.

## 3. B checks privacy and availability

1. Sign out; sign in as **Customer B**. Open My appointments.
   - A's appointment should not appear. Existing B records are B's own records.
2. Open Book an appointment and choose A's service, provider, duration and date.
   - A's occupied interval should not be offered. A 10:00–11:00 session also blocks a 10:30 start.
   - You see availability, not A's identity or description.
3. Change provider to **Omar Nabil**.
   - Expect Omar's own availability. A provider change does not guarantee a free time; it checks that provider's hours and reservations.
4. You may book a separate non-overlapping session for B using another description. B also cannot book two simultaneous appointments with different providers.

## 4. A changes or removes their plan

1. Sign in as A and find the reference in My appointments.
2. Click **Reschedule**, choose another provider/time/duration, Review appointment, then **Confirm reschedule**.
   - Expect the same reference at the new time. The old time is released. If the target was taken meanwhile, the original stays booked and you get a conflict message.
   - Moving to another provider clears the previous provider's joining instructions/link; the new provider supplies their own. The original description and history stay.
3. Click **Cancel appointment**.
   - Expect a confirmation dialog. **Keep appointment** or Escape closes it without changing the booking.
4. Reopen the dialog; optionally type a reason and click **Confirm cancellation**.
   - Expect a cancellation confirmation. Choose Status → cancelled to inspect the record. The time is available again.
5. On a cancelled record, click **Delete appointment**, read the explanation and **Confirm deletion**.
   - Expect it to disappear from A's list. Staff/provider history remains.
6. Alternatively delete a future confirmed appointment more than an hour ahead.
   - The dialog explains that this also cancels the reservation and releases the time. It does both in one operation.

Customers can move/cancel up to one hour before the start. After that deadline the card explains the limit; staff can help with a future cancellation. Past/in-progress sessions are not rescheduled or cancelled as if their time were still usable.

## 5. Use your own time zone

1. Click **Account** and choose your **Time zone**, for example Europe/London, Asia/Tokyo or America/New_York.
2. Click **Save profile**, then open My appointments.
   - Expect the same reference/real appointment, displayed in that zone. The date can change when the zone is far away.
   - Switching the zone never moves the reservation. The date picker and date filters also use your selected display zone.
3. A provider separately chooses their **Working time zone** under Availability. That sets when their weekly business hours apply. Their Account zone only changes what they see.
4. Account also changes your name/password. Changing the password signs out all that account's sessions; sign back in with the new password.

## 6. Staff assists A or B

1. Sign in as **Staff**. Expect Staff schedule, Availability, Book for a customer, Services & providers, Updates and Account.
2. In Staff schedule, search a reference, customer name or description; filter by provider/date/status.
   - Staff see all business bookings, including records customers removed. This is intentional business access.
3. Click **Book for a customer**. Search the customer's name/email and choose the registered account.
4. Choose service/provider/duration/date/time, add the request description, review and confirm.
   - Expect the created reference and the schedule filtered to that reference. Clear filters restores the full business list.
   - A can see a booking staff created for A. Staff cannot invent a booking for an unregistered email; the customer registers first.
5. Use Reschedule or Cancel appointment on an eligible booking.
   - Staff must enter a meaningful reason. The confirmation button stays disabled until that reason is present.
   - A gets an update; history says who made the change and why.
6. After a session's end, open its details as staff or the assigned provider.
   - Expect Record outcome with **Completed** or **Customer did not attend**. Before the end this control does not appear. Recording an outcome is final in this version.

## 7. Staff creates an actual new service and provider

1. As Staff, click **Services & providers → Services → Add service**.
2. Enter “Printer troubleshooting”, a useful description, allowed lengths **30 and 60**, default 30, remote or in-person. For in-person, enter a real meeting location. Add preparation instructions.
3. Click **Save service**.
   - Expect the service in the catalog. A service needs an assigned provider with working hours to have bookable times.
4. Click **Providers → Add provider**.
5. Enter a provider name, a unique email, and an initial password of at least 10 characters. Choose their initial working/display zone and check Printer troubleshooting.
6. Click **Save provider**.
   - Expect a provider profile and account, with **no weekly hours yet**. No customer can book this provider until hours are saved.
7. The provider signs in using **Use another email** and that initial password. They can change it under Account. Share passwords privately.
8. Staff can instead **Edit provider** to assign an existing provider to the new service. Providers may deliver several services; customers never edit the catalog.
9. The catalog initially shows active items. Use **Catalog status** to inspect archived services or retired providers; choose All records to include both. To restore an archived service, edit it and check Available for new bookings.
10. To archive a service, edit it and uncheck Available for new bookings, then Save service.
   - It disappears from new booking choices. Existing booking snapshots/history remain readable.
11. To retire a provider, edit and uncheck Accepting new bookings.
    - If future confirmed appointments remain, saving refuses and lists the references to handle first. Reassign/cancel them before retirement.

## 8. Provider saves hours, breaks and holidays

1. As the new provider, click **Availability**. Staff can do the same and select a provider using Manage provider.
2. Set **Working time zone**. Set Break after each appointment, for example 15 minutes.
3. For Monday, click Add time window and set 09:00–12:00. Add another for 13:00–17:00. Repeat for the desired weekdays. Leave weekends empty if closed.
4. Click **Save working hours**.
   - Expect a success message. Customers now see only sessions that fit these local windows and do not overlap a booking/buffer.
   - Example: a session ending 11:00 with a 15-minute buffer prevents an 11:00 start and permits 11:15 if it otherwise fits.
5. For a holiday, choose From date and Through date, keep Closed / time off, add a note and click **Save date exception**.
   - Expect a closed exception and no customer times on those dates.
   - If an appointment would be stranded, the save is refused with its reference. Handle that appointment first. Nothing is silently cancelled.
6. For an exceptional working day, choose Custom working hours and add a window instead of Closed. Save it.
   - Those hours replace that date's normal weekly hours.
7. Click **Remove exception** to return that day to weekly hours.
   - It also checks existing confirmed appointments before changing availability.
8. If two people edit the same schedule, the second save reports an outdated version. **Reload saved hours** discards local edits and loads the saved version; then make and save the intended changes again.

## More scenarios

Use the [saved scenarios](REAL-LIFE-SCENARIOS.md) for additional checks. [Verification](VERIFICATION.md) records automated results; [defect reports](../qa/defects/README.md) show reproducible examples.
