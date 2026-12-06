// Public route metadata only. No API calls or changes to routing.
export const SITE_NAME = "ILS Egypt";
export const SITE_ORIGIN = "https://www.ilsegypt.com";

export const publicSeo = {
  "/": ["Freight Forwarding & Logistics in Egypt", "Explore ILS Egypt's freight forwarding and logistics solutions, including air freight, sea freight, road transportation and customs clearance."],
  "/about-ils/philosophy": ["Our Philosophy", "Discover the philosophy behind ILS Egypt and its approach to logistics and customer service."],
  "/about-ils/purpose-and-strategy": ["Purpose and Strategy", "Learn about ILS Egypt's purpose and strategy for logistics and supply chain services."],
  "/about-ils/values": ["Our Values", "Explore the values that guide ILS Egypt's approach to business and logistics services."],
  "/solutions": ["Logistics Solutions", "Explore freight forwarding, customs clearance, project transport, warehousing, consolidation and cargo insurance solutions from ILS Egypt."],
  "/solutions/air-freight": ["Air Freight Services", "Explore air freight and international air cargo services from ILS Egypt."],
  "/solutions/sea-freight": ["Sea Freight Services", "Explore sea freight and ocean shipping solutions for international cargo with ILS Egypt."],
  "/solutions/road-transportation": ["Road Transportation", "Learn about road freight and cargo transportation solutions from ILS Egypt."],
  "/solutions/customs-clearance": ["Customs Clearance", "Explore ILS Egypt's customs clearance services and support for import and export shipments."],
  "/solutions/project-transport": ["Project Transport", "Discover project cargo transportation and logistics solutions from ILS Egypt."],
  "/solutions/warehousing-distribution": ["Warehousing and Distribution", "Explore warehousing and distribution solutions from ILS Egypt."],
  "/solutions/consolidations": ["Cargo Consolidation", "Learn about cargo consolidation services from ILS Egypt."],
  "/solutions/cargo-insurance": ["Cargo Insurance", "Explore cargo insurance solutions for freight shipments with ILS Egypt."],
  "/industries/healthcare": ["Healthcare Logistics", "Explore logistics solutions for the healthcare industry with ILS Egypt."],
  "/industries/automotive": ["Automotive Logistics", "Explore transportation and logistics solutions for the automotive industry with ILS Egypt."],
  "/industries/energy": ["Energy Logistics", "Discover logistics solutions for the energy industry with ILS Egypt."],
  "/industries/retail": ["Retail Logistics", "Explore logistics and distribution solutions for the retail industry with ILS Egypt."],
  "/industries/industrial": ["Industrial Logistics", "Discover logistics solutions for industrial cargo and supply chains with ILS Egypt."],
  "/industries/technology": ["Technology Logistics", "Explore logistics solutions for the technology industry with ILS Egypt."],
  "/resources/incoterms": ["Incoterms", "Explore Incoterms and their role in international shipping and trade responsibilities."],
  "/resources/dangerous-goods-labels": ["Dangerous Goods Labels", "Explore dangerous goods labels and shipping hazard classifications in the ILS Egypt resources section."],
  "/resources/cbm-calculator": ["CBM Calculator", "Use the ILS Egypt CBM calculator to estimate cargo volume in cubic meters and compare container capacities."],
  "/resources/container-types": ["Shipping Container Types", "Explore shipping container types and their uses for different kinds of cargo."],
  "/resources/nafeza-platform": ["Nafeza Platform", "Learn about Egypt's Nafeza platform and its role in import and customs procedures."],
  "/resources/customs-duties-calculator": ["Customs Duties Calculator", "Use the ILS Egypt customs duties calculator to estimate customs-related costs."],
  "/join-ils/agent-opportunity": ["Agent Opportunities", "Explore agent partnership opportunities and submit an inquiry to ILS Egypt."],
  "/join-ils/recruitment": ["Careers and Recruitment", "Explore career opportunities and apply to join the ILS Egypt team."],
  "/contact-ils/locations": ["Our Locations", "Find ILS Egypt locations and contact information."],
  "/contact-ils/get-a-quote": ["Request a Freight Quote", "Request a quotation for your freight and logistics requirements from ILS Egypt."],
  "/news": ["News and Media Room", "Read the latest news and updates from ILS Egypt."],
  "/privacy-policy": ["Privacy Policy", "Read the ILS Egypt privacy policy and learn how personal information is handled."],
  "/cookie-policy": ["Cookie Policy", "Read the ILS Egypt cookie policy and learn about website storage technologies."],
};

const authTitles = {
  "/login": "Login",
  "/forgot-password": "Forgot Password",
  "/activate-account": "Activate Account",
  "/reset-password": "Reset Password",
};

export function routeSeo(pathname) {
  const path = pathname.replace(/\/+$/, "").toLowerCase() || "/";
  const entry = Object.hasOwn(publicSeo, path) ? publicSeo[path] : null;
  if (entry) return { title: entry[0], description: entry[1] };
  if (Object.hasOwn(authTitles, path)) return { title: authTitles[path], description: "" };
  // Do not turn IDs, private routes, or arbitrary URL input into metadata.
  if (path.startsWith("/news/")) return { title: "News", description: "" };
  return { title: "", description: "" };
}

// Only exact, known direct CMS aliases. The static routes load these same
// category/page titles. Do not guess aliases for newly created or nested pages.
export const cmsCanonicalAliases = {
  "/pages/about-ils/philosophy": ["/about-ils/philosophy", "Philosophy"],
  "/pages/about-ils/purpose-and-strategy": ["/about-ils/purpose-and-strategy", "Purpose and Strategy"],
  "/pages/about-ils/ils-values": ["/about-ils/values", "ILS Values"],
  "/pages/ils-solutions/air-freight": ["/solutions/air-freight", "Air Freight"],
  "/pages/ils-solutions/sea-freight": ["/solutions/sea-freight", "Sea Freight"],
  "/pages/ils-solutions/road-transportation": ["/solutions/road-transportation", "Road Transportation"],
  "/pages/ils-solutions/customs-clearance": ["/solutions/customs-clearance", "Customs Clearance"],
  "/pages/ils-solutions/ils-projects-transport": ["/solutions/project-transport", "ILS Projects Transport"],
  "/pages/ils-solutions/warehousing-and-distribution": ["/solutions/warehousing-distribution", "Warehousing & Distribution"],
  "/pages/ils-solutions/consolidations": ["/solutions/consolidations", "Consolidations"],
  "/pages/ils-solutions/cargo-insurance": ["/solutions/cargo-insurance", "Cargo Insurance"],
  "/pages/ils-industries/healthcare-logistics": ["/industries/healthcare", "Healthcare Logistics"],
  "/pages/ils-industries/automotive-logistics": ["/industries/automotive", "Automotive Logistics"],
  "/pages/ils-industries/energy": ["/industries/energy", "Energy"],
  "/pages/ils-industries/retail-logistics": ["/industries/retail", "Retail Logistics"],
  "/pages/ils-industries/industrial-logistics": ["/industries/industrial", "Industrial Logistics"],
  "/pages/ils-industries/technology": ["/industries/technology", "Technology"],
  "/pages/resources/incoterms": ["/resources/incoterms", "Incoterms"],
  "/pages/resources/dangerous-goods-labels": ["/resources/dangerous-goods-labels", "Dangerous Goods Labels"],
  "/pages/resources/container-types": ["/resources/container-types", "Container Types"],
};
