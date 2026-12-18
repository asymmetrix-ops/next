export type PressReleaseSection =
  | { type: "paragraph"; text: string }
  | { type: "heading"; text: string }
  | { type: "quote"; text: string; attribution?: string }
  | { type: "contact"; name: string; email: string };

export type PressRelease = {
  slug: string;
  category: string;
  title: string;
  strapline: string;
  date: string;
  location: string;
  sections: PressReleaseSection[];
};

const PRESS_RELEASES_CHRONOLOGICAL: PressRelease[] = [
  {
    slug: "seed-funding",
    category: "Seed Funding",
    title:
      "Asymmetrix Raises £500k in Seed Funding to Expand Data & Analytics Intelligence Platform",
    strapline:
      "Investment from seasoned data and research sector leaders accelerates growth of the source of truth for institutional investors in the D&A landscape",
    date: "2025-04-01",
    location: "London",
    sections: [
      {
        type: "paragraph",
        text: "London — April 2025 — Asymmetrix Intelligence, the subscription intelligence platform mapping the global Data & Analytics industry, has closed a $500,000 seed round led by Neil Bradford, alongside Andrew Addams and Charlie Teviot. The capital will fuel platform expansion, product development, and client growth across institutional investors, PE firms, M&A advisors, and corporates.",
      },
      {
        type: "paragraph",
        text: "The Data & Analytics sector comprises dozens of fragmented business categories from Information Services and DaaS to Market Intelligence and B2B Media. Asymmetrix unites this landscape into a single source of truth, with profiles on 6,300+ companies across 42+ sectors, deal coverage spanning 5,000+ transactions, and actionable intelligence on 2,700+ investors and 270+ advisors.",
      },
      {
        type: "quote",
        text: "The D&A space is structurally broken — investors and operators lack the integrated intelligence they need to navigate it. This round validates that the market is ready for a single source of truth. We're building the intelligence layer that PE firms, corporates, and advisors rely on to make better decisions in the fastest-moving corner of software.",
        attribution: "Alex Boden, Asymmetrix CEO",
      },
      {
        type: "paragraph",
        text: "Asymmetrix' early client base includes Burghclere, Collingwood, ECI, Endicott Capital, FPE, Mayfair, Motive, Perwyn, Plural, and Raymond James.",
      },
      {
        type: "contact",
        name: "Honor Crean",
        email: "h.crean@asymmetrixintelligence.com",
      },
    ],
  },
  {
    slug: "product-updates",
    category: "Product Updates",
    title:
      "Asymmetrix Launches Deal Radar, Redesigned Company Profiles, and Enhanced Filtering",
    strapline:
      "Q2 2026 product updates bring real-time deal intelligence, AI defensibility benchmarking, and improved search to institutional investors",
    date: "2026-06-01",
    location: "London",
    sections: [
      {
        type: "paragraph",
        text: "London — June 2026 — Asymmetrix Intelligence has shipped three major product updates designed to help institutional investors track and act on market opportunities faster.",
      },
      {
        type: "heading",
        text: "Deal Radar: Live Transaction Intelligence",
      },
      {
        type: "paragraph",
        text: "Deal Radar brings proprietary intelligence on upcoming transactions and deal signals directly into the Asymmetrix dashboard. Investors can now see early-stage deal activity across the Data & Analytics sector, surfacing acquisition targets and portfolio company moves up to 18 months before they hit the market.",
      },
      {
        type: "heading",
        text: "Company Profile Redesign: AI Defensibility Index",
      },
      {
        type: "paragraph",
        text: "The redesigned company profile goes beyond basic operational metrics. It now includes information on companies' core products, user bases, and use cases — plus Asymmetrix' proprietary AI Defensibility Index, a framework measuring each company's vulnerability to AI replication. This addresses a critical question for investors evaluating software businesses in a rapidly changing AI landscape.",
      },
      {
        type: "heading",
        text: "Improved Search and Filtering",
      },
      {
        type: "paragraph",
        text: "Every filter applied now appears as an editable chip at the top of the companies list, giving users complete visibility into what's narrowing their results. Filters can be edited in-place or removed instantly. Any filter can also become a column with a single click, enabling the exact view each user needs.",
      },
      {
        type: "quote",
        text: "This quarter we focused on helping investors find the deals that matter and understand the companies behind them. Deal Radar changes how early investors identify opportunities. The AI Defensibility Index addresses something institutional money is asking about every week now. And the search redesign makes our platform feel less like a database and more like a working tool.",
        attribution: "Alex Boden, CEO of Asymmetrix",
      },
      {
        type: "paragraph",
        text: "The updates are available now to all Asymmetrix subscribers. Q3 priorities include financial intelligence screening (revenue, EBITDA, ARR, NRR benchmarking), MCP integration for AI workflow embedding, and competitive benchmarking tools.",
      },
      {
        type: "contact",
        name: "Honor Crean",
        email: "h.crean@asymmetrixintelligence.com",
      },
    ],
  },
  {
    slug: "25-clients-milestone",
    category: "Company Milestone",
    title:
      "Asymmetrix Reaches 25+ Clients, Expanding Across PE, Corporates, and Advisors",
    strapline:
      "Six months after launch, platform adopted by institutional investors, private equity firms, and M&A advisors across Europe and North America",
    date: "2026-07-01",
    location: "London",
    sections: [
      {
        type: "paragraph",
        text: "London — July 2026 — Asymmetrix Intelligence has crossed 25 active clients, marking a milestone validation of its thesis that institutional investors and operators lack integrated intelligence on the Data & Analytics sector. The client base spans PE firms, corporates, M&A advisors, and institutional investors across Europe and North America.",
      },
      {
        type: "paragraph",
        text: "Among early adopters are Burghclere, Collingwood, ECI, Endicott Capital, FPE, Mayfair, Motyve, Perwyn, Plural, and Raymond James — representing some of the most active allocators in the D&A space.",
      },
      {
        type: "quote",
        text: "Getting to 25 clients in six months tells us we're solving a real problem. These aren't pilot users or free trial sign-ups. They're paying customers who rely on our data to make allocation decisions, identify targets, and understand market structure. That validation gave us the confidence to raise our seed round and build toward the next phase.",
        attribution: "Alex Boden, CEO of Asymmetrix",
      },
      {
        type: "paragraph",
        text: "The milestone coincides with Asymmetrix' seed funding announcement and the appointment of Neil Bradford as Chairman. The platform now tracks 6,300+ companies across 42 sectors, 2,700+ investors, 270+ advisors, and 5,000+ deals. Recent product launches — Deal Radar, the redesigned Company Profile with AI Defensibility Index, and enhanced search and filtering — are expanding use cases across the investor base.",
      },
      {
        type: "paragraph",
        text: "The next phase involves geographic expansion, financial metrics integration, and deeper integrations with investor workflows via MCP (Model Context Protocol) partnerships.",
      },
      {
        type: "contact",
        name: "Honor Crean",
        email: "h.crean@asymmetrixintelligence.com",
      },
    ],
  },
  {
    slug: "news-desk-launch",
    category: "Company News",
    title: "Asymmetrix Launches News Desk",
    strapline:
      "Jordan Bintcliffe appointed to lead a dedicated news operation breaking M&A, fundraise and live deal stories across the Data & Analytics industry",
    date: "2026-10-06",
    location: "London",
    sections: [
      {
        type: "paragraph",
        text: "LONDON, 6 October 2026 — Asymmetrix, the intelligence platform for the Data & Analytics industry, today announces the appointment of Jordan Bintcliffe to lead the Asymmetrix News Desk. The desk will break news on M&A, fundraises and live deal processes involving Data & Analytics companies worldwide.",
      },
      {
        type: "paragraph",
        text: "The appointment formalises a news operation that has already broken a series of exclusive stories since August 2026. It also signals Asymmetrix's commitment to becoming the first place dealmakers, investors and operators look for market-moving information on the Data & Analytics sector.",
      },
      {
        type: "heading",
        text: "The Asymmetrix News Desk",
      },
      {
        type: "paragraph",
        text: "The News Desk exists to report Data & Analytics deals before they are announced. Its focus is sell-side mandates, live auctions, fundraises, recapitalisations, valuation expectations and the advisers and bidders behind them.",
      },
      {
        type: "paragraph",
        text: "The desk complements Asymmetrix's existing database of Data & Analytics companies, investors, advisers and corporate events, and its published research reports. News stories are linked to the companies, sectors and transactions they cover, so subscribers can move straight from a scoop to the underlying data.",
      },
      {
        type: "paragraph",
        text: "Since August 2026, the desk has broken exclusive stories on agreed acquisitions, stalled and relaunched auctions, sell-side adviser pitches and mandates, private credit recapitalisations, and early-stage fundraises. Coverage to date spans Data & Analytics sub-sectors including Data Centres and Digital Infrastructure, Energy & Commodities, Maritime, Wealth Management and Regulatory Technology. Under Jordan Bintcliffe's leadership the desk will broaden that coverage and increase its publishing frequency.",
      },
      {
        type: "quote",
        text: "Data & Analytics is one of the most active corners of the M&A market, but it has never had a dedicated news service. Jordan brings exactly the sourcing instincts and deal knowledge we need to change that. The news desk means our clients will be privy to exclusive and proprietary news on deals in or coming to market.",
        attribution: "Alex Boden, CEO and Founder of Asymmetrix",
      },
      {
        type: "quote",
        text: "The Data & Analytics industry is full of stories that never make it into the mainstream financial press. I want the Asymmetrix News Desk to be where those stories are told first – and told accurately. I'm keen to hear from anyone who is also active in or following the market.",
        attribution: "Jordan Bintcliffe",
      },
      {
        type: "heading",
        text: "Got a tip?",
      },
      {
        type: "paragraph",
        text: "Asymmetrix welcomes information from founders, executives, investors, advisers and other market participants about developments at Data & Analytics companies, such as transactions, fundraises, adviser appointments and leadership changes. Contact Jordan Bintcliffe: j.bintcliffe@asymmetrixintelligence.com or +44 204 634 2027.",
      },
      {
        type: "heading",
        text: "About Jordan Bintcliffe",
      },
      {
        type: "paragraph",
        text: "Jordan Bintcliffe is a London-based financial journalist with a background of breaking news in private credit and infrastructure project finance. Most recently he worked as an energy and infrastructure project finance journalist and has bylines in titles including London Stock Exchange Group's Project Finance International (PFI), Exile Group's Proximo, Green Street News, and Octus.",
      },
      {
        type: "paragraph",
        text: "Before joining Asymmetrix he founded Off Record Story, a specialist freelance news business covering energy and infrastructure project finance.",
      },
      {
        type: "paragraph",
        text: "Earlier in his career, Jordan Bintcliffe was senior reporter for Western Europe at PFI. He also covered debt issuers, high-yield issuers and distressed borrowers in EEMEA at Octus. Prior to those roles he was senior reporter, EMEA, at Green Street News. Across these roles he has built a track record of sourcing exclusive deal stories from bankers, advisers, investors, sponsors and founders.",
      },
      {
        type: "heading",
        text: "About Asymmetrix",
      },
      {
        type: "paragraph",
        text: "Asymmetrix is an intelligence platform dedicated to the Data & Analytics industry. It combines a proprietary database of Data & Analytics companies, investors, advisers and corporate events with company and sector analysis, deal perspectives, executive interviews and, now, breaking news from the Asymmetrix News Desk.",
      },
      {
        type: "contact",
        name: "Honor Crean",
        email: "h.crean@asymmetrixintelligence.com",
      },
    ],
  },
  {
    slug: "summit-new-york-2027",
    category: "Events",
    title: "Asymmetrix Summit heads to New York on 13 April 2027",
    strapline:
      "The second Asymmetrix Summit and the first in New York follows the inaugural London Summit",
    date: "2026-12-18",
    location: "London",
    sections: [
      {
        type: "paragraph",
        text: "London, 18 December 2026 – The Asymmetrix Summit New York 2027 (events.asymmetrixintelligence.com/new-york-2027) will take place on Tuesday 13 April 2027 at Quorum by Convene in New York City. The event is the second in the Asymmetrix Summit Series and the first to be held in New York.",
      },
      {
        type: "paragraph",
        text: "The Summit follows the inaugural Asymmetrix Summit, held on 3 November 2026 at Nobu Hotel London Portman Square. The London Summit brought together founders, CEOs and senior executives of Data & Analytics businesses with private equity and venture capital investors, investment bankers and M&A advisers for a day of candid discussion on the issues shaping the sector, from the impact of AI on data businesses and valuations to deal dynamics, private markets and energy and commodities.",
      },
      {
        type: "paragraph",
        text: "New York 2027 will follow the same format: a single track, 200 seats and an invitation-only audience of corporate executives, investors and advisers active in Data & Analytics. Plural Strategy joins once again as Strategic Partner. The agenda and speakers will be announced in the coming months.",
      },
      {
        type: "quote",
        text: "Our inaugural London Summit showed how much appetite there is for a setting in which the Data & Analytics industry can convene, network and speak candidly about pressing issues facing them today. Many of the most active data businesses, investors and advisers in the sector are based in the US, so New York is the natural next step for the Summit Series.",
        attribution: "Alex Boden, Founder and CEO of Asymmetrix",
      },
      {
        type: "heading",
        text: "Register your interest",
      },
      {
        type: "paragraph",
        text: "Attendance at the Asymmetrix Summit is by invitation only. To register your interest in attending, visit events.asymmetrixintelligence.com/new-york-2027 or email events@asymmetrixintelligence.com.",
      },
      {
        type: "heading",
        text: "Sponsorship opportunities",
      },
      {
        type: "paragraph",
        text: "A limited number of partnership opportunities are available. For more information, email events@asymmetrixintelligence.com or visit the event website at events.asymmetrixintelligence.com/new-york-2027.",
      },
      {
        type: "heading",
        text: "About Asymmetrix",
      },
      {
        type: "paragraph",
        text: "Asymmetrix is the source of truth for the Data & Analytics sector. We combine a proprietary database of companies, financial metrics and transactions with original sector research – helping investors, operators and advisers source deals, diligence companies and develop investment theses.",
      },
      {
        type: "contact",
        name: "Honor Crean",
        email: "h.crean@asymmetrixintelligence.com",
      },
    ],
  },
];

// Newest press release first.
export const PRESS_RELEASES: PressRelease[] = [
  ...PRESS_RELEASES_CHRONOLOGICAL,
].sort(
  (a, b) => new Date(b.date).getTime() - new Date(a.date).getTime()
);

export function getPressRelease(slug: string): PressRelease | undefined {
  return PRESS_RELEASES.find((release) => release.slug === slug);
}

export function formatPressReleaseDate(value: string): string {
  const date = new Date(value);
  if (Number.isNaN(date.getTime())) return value;
  return date.toLocaleDateString("en-GB", {
    month: "long",
    year: "numeric",
  });
}
