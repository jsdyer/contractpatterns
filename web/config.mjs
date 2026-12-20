export default {
  "title": "Contract Patterns",
  "intro": "Find a supplier, compare awards and trace how a contract changed.",
  "eyebrow": "Canada · Federal procurement",
  "accent": "#086a59",
  "tint": "#e4f1e8",
  "method": [
    "The collection covers federal disclosures with contract dates in a rolling 12-month window. Recent months may be incomplete. Amendments can retain an older contract date and fall outside this window.",
    "Departments report these figures. The records are unaudited. Procurement rules and thresholds vary. Repeated awards are leads for further research. They cannot establish contract splitting.",
    "Supplier matching ignores case, punctuation and accents. Names can refer to different businesses. Check the department, procurement identifier and original record before linking disclosures.",
    "The Amount column uses the original award or the change reported in an amendment. Adding cumulative totals would count the same money more than once. Reporting quarters may differ from approval dates."
  ],
  "id": "contractpatterns",
  "explorer-title": "Search contract disclosures",
  "cadence": "Weekly automated collection. Source dates and capture dates are shown separately.",
  "facets": [
    {
      "key": "department",
      "label": "Department"
    },
    {
      "key": "kind",
      "label": "Record type"
    },
    {
      "key": "year",
      "label": "Contract year"
    }
  ],
  "columns": [
    {
      "key": "vendor",
      "label": "Supplier"
    },
    {
      "key": "department",
      "label": "Department"
    },
    {
      "key": "date",
      "label": "Contract date"
    },
    {
      "key": "kind",
      "label": "Type"
    },
    {
      "key": "amount",
      "label": "Amount (CAD)",
      "money": true
    },
    {
      "key": "contract",
      "label": "Procurement ID"
    }
  ],
  "related": [
    {
      "label": "Cloud Ledger",
      "url": "https://coolcode.ca/cloud-ledger/"
    },
    {
      "label": "Lobby Trail",
      "url": "https://coolcode.ca/lobbytrail/"
    }
  ],
  "controls": [
    {
      "key": "min",
      "label": "Minimum CAD",
      "type": "number"
    },
    {
      "key": "max",
      "label": "Maximum CAD",
      "type": "number"
    },
    {
      "key": "days",
      "label": "Repeat window",
      "options": [
        {
          "value": "7",
          "label": "7 days"
        },
        {
          "value": "30",
          "label": "30 days"
        },
        {
          "value": "90",
          "label": "90 days"
        }
      ],
      "default": "30"
    }
  ]
};
