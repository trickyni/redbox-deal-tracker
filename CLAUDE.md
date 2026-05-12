# redbox deal reporter - specs

## Abstract

This is a full-stack application that looks through pre-listed website for deals, sales, or offers.
The HTML for the front-page of each website is parsed through jina, the AI reader. It is then grepped for keywords, and if one of those keywords is found- passed to Claude.AI (haiku 4.5) to parse it for the required information.
Information is then presented to the user in the form of a spreadsheet, featured in a modern, attractive web application designed in react.
Importantly, the application can quickly assemble a "report", a copy-able text snippet containing relevant information on selected deals, to be shared.

## Stack

Jina for perliminary website parsing.
Claude.AI web-searches for information-gathering
PostgresSQL for databasing
NodeJS for API
React for frontend

No hosting for the moment, we're making a demo.
Railway or Google Cloud Run may be used later, but that's to be confirmed.

## Backend

First, currently-available data is inspected. There is no need to inspect a website for which it is already known that there is an active sale.
Data stored for AI-use is also reviewed. Websites where there's indication of previous mistakes should be inspected with extra care.
The front page of each listed website is acquired via JINA, the AI reader, grep searched for specific keywords, and, if found, passed on to Claude.AI parses each given document for the required information:

- Sale status (yes/no)
- Sale event/occasion (name of holiday, etc)
- sale duration (start time, end time, remaining time)

Important: Agent will avoid mistaking a "sales/deals" page for an ongoing sale event
Important: Agent will exclude "welcome" deals, first purchase discounts, new membership discounts, etc. Only limited time sales are relevant data.

Errors (Jina returning error, AI unable to parse HTML) should be flagged. An error should be outputted to a log accessible from the web-app.

## Data

A User-defined list of website names, links, and each websites category must be saved in a failure-proof state, to be changed only by the user.

The initial list is imported from `initial-website-list.csv` Later additions will be made via the user interface.

There is minimal need for long-term preservation of the data gathered by the AI. However, confirmed data on sites with an active sale should be kept in a stable and fail-proof state. There must be no risk of AI agent changing confirmed data.

Users will manually confirm or deny whether the data provided by the AI is accurate.
If confirmed, the data is stored for the duration of the sale.
If denied, data is stored for the AI agent's use, indicating to it that they've made a mistake, prompting it to examine the HTML more carefully next search-cycle.

## User Interface

### Confirm/deny buttons

Users manually verify whether data is accurate. Roughly cell-size square buttons to the left of each spreadsheet row.

### Header buttons

#### "Export to Google Sheets" button

Red button
Exports all sites with an active sale to a pre-defined google sheets document, alongside all up-to-date information about them.
Additionally, this export will include a column detailing whether the data has been verified manually via the "confirm" button.
"Denied" rows will not be exported.

In the export, user-verified data is always on top

#### "Add" button

White button
For adding new websites. Opens a pop-up window with fields for "Name", "URL", and "Category"

#### Scan button

red button
A button to initiate a new search through the websites. Websites with **verified and relevant** information aren't searched.

While a scan is active, a popup window will appear, showing a running log of the scan status for each site.
It will also include a "time elapsed" timer, showing how long the scan has been going for
At the bottom of the window, a "cancel scan" button, to cancel the ongoing scan and close the popup window.

#### Filter button

White button
Brings out a popup window with multi-select checkboxes for "Events" and "Categories".
The window features an "apply filter" Button at the bottom.
Clicking it closes the window, and makes the spreadsheet display only items matching the filter criteria.
While a filter is active, the "remove filter" button is also visible.

#### "Remove filter" Button

white button
This button Becomes visible when a filter is active. Clicking it removes all filters.

### The spreadsheet

The spreadsheet includes the following columns for every website of the pre-listed websites

- website category (shoes, clothes, toys, etc)
- Name (links to the website's URL)
- status (is there a deal yes/no)
- event/occasion for the deal (valentines, christmas, etc)
- duration of the deal (start time, end time, remaining time)

By default, the spreadsheet is sorted by "status", then "event", and then "duration"
Websites without an active sale must be grayed out significantly while still readable.

Header cells "Category", "Status", "Event", and "Duration" should all have a sorting button to the right of the text.
Regardless of sorting criteria, "Status: No sale" websites are ALWAYS at the bottom of the list.
Clicking on an instance of "Category" or "Event" filters the list to display only websites fitting that event or that category.

Each cell in the spreadsheet can be edited manually by the user.
To the left of each row is the "Confirm/Deny" user interface.
The "confirm" button is the indication of a user that they've verified the data on the spreadsheet is accurate, "locking" it from potential changes.

The "deny" button indicates that the data is inaccurate. The row is grayed out, and flagged to the agent for a careful rescan.
While in "denied" status, the "confirm" button is grayed out, but the deny button remains red, distinguishing the row from other "inactive" rows, and allowing the user to "un-deny" by clicking the button again.

Once the next scan is initiated, all "denied" rows are rescanned alongside the inactive websites, and their "denied" status is reset.

## Web design

### Colors and Branding

**Redbox Parcel Stylesheet to be supplied, use placeholders in the meantime**

- The Redbox Parcel logo in the top-right corner
- Elements should use the Redbox Parcel color palette whenever possible, so long as readability and accessibility are maintained.

Rows of websites with active cells should have a soft green background
Faulty/error spreadsheet rows should have a soft red background and a red exclamation mark next to the website's name/link

### UX

Big, comfortable buttons. Wide Spreadsheet cells, Wide dropdown menus.
Modern, minimalist design, subtle one-tone shadow on buttons. Rounded corners.
