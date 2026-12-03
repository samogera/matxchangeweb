import type { Role } from "./RolePage";

/** Copy for the public role pages, as approved on the design canvas. */
export const ROLES: Record<string, Role> = {
 "collectors": {
  "slug": "collectors",
  "icon": "collector",
  "tag": "For collectors",
  "h1": "Sell what you collect. Get paid when it's weighed.",
  "lede": "Log each pickup on your phone, sell to any yard on MatXchange, and get your money on mobile money the moment your material hits the scale.",
  "cta": "Join free",
  "signup": "/signup",
  "img": "/brand/sol-collector.webp",
  "alt": "A collector sorting bottles",
  "featsTitle": "Everything you need to earn more from every kilo",
  "feats": [
   [
    "Paid on the spot",
    "The yard weighs your bag and the money goes straight to your mobile money number, with a receipt for every sale."
   ],
   [
    "Every pickup on record",
    "Your phone adds the place and time when you log a pickup. Add a photo, and that record follows the material all the way to the recycler."
   ],
   [
    "Work your way",
    "Sell under a yard you work with, or stay independent and sell to whichever yard pays best that day."
   ],
   [
    "A history you can show",
    "Every sale, kilo and shilling in one place, ready to share when someone asks what you earn."
   ]
  ],
  "stepsTitle": "From pickup to payment",
  "steps": [
   [
    "Sign up with your phone",
    "Your phone number is all you need. Email is optional."
   ],
   [
    "Log the pickup",
    "Choose the material, add a rough weight and a photo. The location fills itself in."
   ],
   [
    "Sell at a yard",
    "See nearby yards and their buying prices. They weigh your material on arrival."
   ],
   [
    "Get paid",
    "The money lands on mobile money with a receipt you can keep."
   ]
  ],
  "faqTitle": "Questions collectors ask",
  "faq": [
   [
    "Do I pay anything to use MatXchange?",
    "No. MatXchange is free for collectors, always."
   ],
   [
    "How fast do I get my money?",
    "As soon as the yard weighs and records your material, the payment is sent to your mobile money. Very large amounts may wait for the yard's finance person to approve them first."
   ],
   [
    "Do I need a smartphone?",
    "No. A yard can register you with just your phone number and pay you. A smartphone lets you log pickups with photos and see your full history."
   ],
   [
    "Can I sell to more than one yard?",
    "Yes, if you're independent. If you work under a yard, you sell through that yard."
   ],
   [
    "What if the weight on my receipt looks wrong?",
    "Ask the yard to check it with you. Every receipt shows whether the weight came straight from the scale or was typed in by hand."
   ],
   [
    "Why does it ask for my location?",
    "So each pickup has a place and time on record. It's taken only when you log a pickup, never in the background."
   ]
  ],
  "endLine": "Start selling smarter today."
 },
 "yards": {
  "slug": "yards",
  "icon": "yard",
  "tag": "For yards and aggregators",
  "h1": "Run your whole yard from one screen.",
  "lede": "Weigh, pay collectors, track stock and sell to recyclers, with a record behind every kilo you buy and sell.",
  "cta": "Register your yard",
  "signup": "/signup",
  "img": "/brand/sol-aggregator.webp",
  "alt": "Workers sorting material at a yard",
  "featsTitle": "Built for the way a yard really works",
  "feats": [
   [
    "Weigh-ins with receipts",
    "Connect your digital scale once. Weights come in on their own, and every collector gets a receipt, even when the internet drops."
   ],
   [
    "Pay collectors in seconds",
    "Top up your float by card or mobile money. Payouts go straight to each collector's mobile money, and your yard covers the transfer fee."
   ],
   [
    "Your collectors, your list",
    "See and manage the collectors who work under you. Independent collectors can still sell to you without joining your team."
   ],
   [
    "Stock and batches",
    "Every kilo you buy lands in stock by material. Group it into batches that keep the full trail back to each pickup."
   ],
   [
    "Sell to recyclers",
    "List batches on the marketplace. Buyers pay by card or mobile money and the money reaches your wallet."
   ],
   [
    "Trucks and trips",
    "Plan trips, assign drivers and follow each load to the recycler's gate on a live map."
   ]
  ],
  "stepsTitle": "Up and running in a day",
  "steps": [
   [
    "Register your yard",
    "Tell us your yard's name and who runs it. We check it, usually within one working day."
   ],
   [
    "Set your buying prices",
    "One price list per material. Collectors see it before they come."
   ],
   [
    "Weigh and pay",
    "Weigh in, share the receipt, and pay from your float."
   ],
   [
    "Batch and sell",
    "Group your stock into batches and sell them to recyclers."
   ]
  ],
  "faqTitle": "Questions yards ask",
  "faq": [
   [
    "How long does it take to get started?",
    "Register your yard and we check it, usually within one working day. Then set your prices and you can weigh straight away."
   ],
   [
    "Do I need a special scale?",
    "No. Most digital scales with a USB or serial cable connect directly. With any other scale you can type the weight in, and the receipt shows it was typed."
   ],
   [
    "How do I pay my collectors?",
    "Top up your float by card or mobile money. Each payout goes straight to the collector's mobile money, and your yard covers the small transfer fee."
   ],
   [
    "What happens when the internet goes down?",
    "Keep weighing. Receipts are saved on the device and sync on their own when you're back online."
   ],
   [
    "Can my staff have their own logins?",
    "Yes. Add your team and give each person a role, such as yard operator, finance or driver."
   ],
   [
    "What does it cost?",
    "Plans are sized to your yard. Request a plan and we'll send you a quote."
   ]
  ],
  "endLine": "Bring your yard onto MatXchange."
 },
 "recyclers": {
  "slug": "recyclers",
  "icon": "recycler",
  "tag": "For recyclers",
  "h1": "Buy material you can trace to the source.",
  "lede": "Bid on sorted, weighed batches from yards across Kenya, follow every truck to your gate, and keep the paperwork in one place.",
  "cta": "Register your company",
  "signup": "/signup",
  "img": "/brand/sol-recycler.webp",
  "alt": "Bales of sorted plastic at a recycling plant",
  "featsTitle": "Supply you can plan around",
  "feats": [
   [
    "Verified batches",
    "Every batch carries its weigh-ins, photos and pickup locations, so you know where the material came from."
   ],
   [
    "Bid and buy",
    "Make offers on listed batches. When a yard accepts, the order and invoice are created for you."
   ],
   [
    "Pay by card or mobile money",
    "Pay invoices online in a few taps. The yard is credited as soon as the payment clears."
   ],
   [
    "Live deliveries",
    "See each inbound truck on a map, with its load and arrival time, and confirm the weight at your gate."
   ],
   [
    "Paperwork in one place",
    "Orders, invoices, delivery weights and the source trail for each batch, all in your account."
   ]
  ],
  "stepsTitle": "How buying works",
  "steps": [
   [
    "Register your company",
    "We check your company, usually within one working day."
   ],
   [
    "Browse and bid",
    "Filter batches by material, grade and county, then make an offer."
   ],
   [
    "Track the truck",
    "Follow the load from the yard to your gate."
   ],
   [
    "Confirm and pay",
    "Record the weight on your weighbridge and pay the invoice online."
   ]
  ],
  "faqTitle": "Questions recyclers ask",
  "faq": [
   [
    "How do I know the material is what the yard says?",
    "Each batch links back to the weigh-ins, photos and pickup locations behind it, and you confirm the delivered weight on your own weighbridge."
   ],
   [
    "Can I see where my delivery is?",
    "Yes. Every inbound truck shows on a live map with its load and expected arrival."
   ],
   [
    "How do I pay?",
    "By card or mobile money through the invoice's pay button. Payments are processed by Paystack."
   ],
   [
    "What does it cost?",
    "Request a plan and we'll send a quote sized to your volumes."
   ]
  ],
  "endLine": "Find your next load on MatXchange."
 },
 "producers": {
  "slug": "producers",
  "icon": "producer",
  "tag": "For producers and PROs",
  "h1": "EPR credits backed by real, weighed tonnage.",
  "lede": "Meet your Extended Producer Responsibility obligations with credits tied to material that was collected, weighed and delivered, and evidence anyone can check.",
  "cta": "Register your company",
  "signup": "/signup",
  "img": "/brand/hero-planetb.webp",
  "alt": "Recyclable material ready for processing",
  "featsTitle": "Compliance you can stand behind",
  "feats": [
   [
    "Credits from delivered material",
    "Each credit is tied to a batch that was weighed at a yard and confirmed at a recycler's gate."
   ],
   [
    "Evidence on every certificate",
    "Each certificate carries an evidence trail back to the weighed receipts behind it, so an auditor can follow it."
   ],
   [
    "Impact for your reports",
    "Tonnage by material, payments to collectors and women's share of earnings, ready for your sustainability report."
   ],
   [
    "Your credits in one place",
    "See the credits you hold and the ones you've retired, and download a certificate for each."
   ]
  ],
  "stepsTitle": "How it works",
  "steps": [
   [
    "Register your company or PRO",
    "We check your company, usually within one working day."
   ],
   [
    "Choose credits",
    "Pick credits by material from verified, delivered tonnage."
   ],
   [
    "Confirm with our team",
    "We confirm the volume and send your invoice."
   ],
   [
    "Download your certificate",
    "Share it with NEMA, your board or your auditors."
   ]
  ],
  "faqTitle": "Questions producers ask",
  "faq": [
   [
    "What is an EPR credit?",
    "A record that a set amount of a material, such as PET, was collected and recycled in Kenya. You use credits to meet your Extended Producer Responsibility obligations."
   ],
   [
    "What backs each credit?",
    "Material that was weighed at a yard, sold to a recycler and confirmed on delivery, with the records to prove it."
   ],
   [
    "Can a credit be counted twice?",
    "No. Once a credit is sold or retired it can't be sold again, and its certificate shows its status."
   ],
   [
    "What does it cost?",
    "Request a plan and we'll send a quote sized to your obligations."
   ]
  ],
  "endLine": "Make your EPR reporting provable."
 },
 "counties": {
  "slug": "counties",
  "icon": "regulator",
  "tag": "For counties and NEMA",
  "h1": "See your county's waste flows as they happen.",
  "lede": "Public waste reports with photos and locations, a map of the collection network, and audit trails for every kilo moved in your area.",
  "cta": "Request access",
  "signup": "/signup",
  "featsTitle": "A clearer view of waste in your area",
  "feats": [
   [
    "Reports from the public",
    "Residents report dumping, overflowing points and spills with a photo and location. You see them, assign them and close them."
   ],
   [
    "The collection network",
    "Yards, collection points and active trucks on one map, without exposing collectors' personal details."
   ],
   [
    "Audit trails",
    "Follow any batch from pickup to recycler, with the weigh-ins, photos and payments behind it."
   ],
   [
    "Vehicles and licences",
    "Check which waste vehicles operating in your county have current NEMA and county licences."
   ]
  ],
  "stepsTitle": "How access works",
  "steps": [
   [
    "Request access",
    "Tell us your county or office."
   ],
   [
    "We verify you",
    "Every regulator account is checked before it can see reports."
   ],
   [
    "Use your dashboard",
    "Reports, maps and audit trails for your area."
   ]
  ],
  "faqTitle": "Questions counties ask",
  "faq": [
   [
    "How do residents report waste?",
    "Through MatXchange's public report page, with a photo and the location. Reports for your area land in your dashboard."
   ],
   [
    "Can residents report anonymously?",
    "Yes. They can report without sharing their name. A photo and location are what make a report useful."
   ],
   [
    "Who can see the data?",
    "Only verified officers for your area, and only what their role allows."
   ],
   [
    "Does it cost the county anything?",
    "Talk to us. We work with counties on access that fits how your office runs."
   ]
  ],
  "endLine": "Bring your county onto MatXchange."
 }
};
