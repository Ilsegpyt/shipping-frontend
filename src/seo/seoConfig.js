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

// Search-focused metadata for established public routes. Keep CMS labels,
// new CMS pages, news articles, and canonical rules independent.
const targetedSearchSeo = {
  "/solutions": ["Freight Forwarding & Logistics Services in Egypt", "Explore ILS Egypt’s air, sea and road freight, customs clearance, project transport, warehousing, cargo consolidation and insurance solutions."],
  "/solutions/air-freight": ["Air Freight & Air Cargo Services in Egypt", "Explore international air freight services from ILS Egypt for time-sensitive cargo and shipments to and from Egypt."],
  "/solutions/sea-freight": ["Sea Freight & Ocean Shipping Services in Egypt", "Explore international sea freight and ocean shipping solutions with ILS Egypt for cargo moving to and from Egypt."],
  "/solutions/road-transportation": ["Road Freight & Cargo Transportation in Egypt", "Explore road freight and cargo transportation services with ILS Egypt for your inland logistics and shipment requirements."],
  "/solutions/customs-clearance": ["Import & Export Customs Clearance in Egypt", "Explore customs clearance services from ILS Egypt for import and export shipments and related customs procedures."],
  "/solutions/project-transport": ["Project Cargo Transportation in Egypt", "Discover ILS Egypt’s project transport and logistics solutions for the transportation requirements of industrial and project cargo."],
  "/solutions/warehousing-distribution": ["Warehousing & Distribution Services in Egypt", "Explore ILS Egypt’s warehousing and distribution solutions for cargo storage, movement and supply chain requirements."],
  "/solutions/consolidations": ["LCL Shipping & Cargo Consolidation in Egypt", "Explore less-than-container-load (LCL) shipping and cargo consolidation services for international shipments with ILS Egypt."],
  "/solutions/cargo-insurance": ["Cargo Insurance for Freight Shipments", "Explore cargo insurance solutions from ILS Egypt to help manage the risks associated with freight shipments."],
  "/industries/healthcare": ["Healthcare Logistics Services in Egypt", "Discover ILS Egypt’s healthcare transport and logistics solutions for the supply chain requirements of healthcare businesses."],
  "/industries/automotive": ["Automotive Logistics Services in Egypt", "Explore transportation and logistics solutions from ILS Egypt for automotive cargo and industry supply chain requirements."],
  "/industries/energy": ["Energy Industry Logistics in Egypt", "Discover ILS Egypt’s transportation and logistics solutions for the cargo and supply chain needs of the energy industry."],
  "/industries/retail": ["Retail Logistics & Distribution in Egypt", "Explore ILS Egypt’s retail logistics and distribution solutions for the movement of goods and retail supply chain requirements."],
  "/industries/industrial": ["Industrial Cargo & Logistics Services in Egypt", "Discover ILS Egypt’s logistics and transportation solutions for industrial cargo and industrial supply chain requirements."],
  "/industries/technology": ["Technology Industry Logistics in Egypt", "Explore logistics and transportation solutions from ILS Egypt for cargo and supply chains in the technology industry."],
  "/resources/incoterms": ["Incoterms Guide for International Shipping", "Learn how Incoterms define the responsibilities of buyers and sellers in international trade and shipping."],
  "/resources/dangerous-goods-labels": ["Dangerous Goods Labels & Hazard Classes", "Explore dangerous goods labels and hazard classifications used in shipping to identify different categories of dangerous cargo."],
  "/resources/cbm-calculator": ["CBM Calculator – Calculate Cargo Volume", "Use the CBM calculator to calculate shipment volume in cubic meters and compare cargo volume with shipping container capacities."],
  "/resources/container-types": ["Shipping Container Types & Uses", "Explore common shipping container types and how different container designs suit different cargo and transportation requirements."],
  "/resources/nafeza-platform": ["Nafeza Platform – Egypt Customs & Imports", "Learn about Egypt’s Nafeza platform and its role in import documentation and customs procedures."],
  "/resources/customs-duties-calculator": ["Egypt Customs Duties Calculator", "Use the ILS Egypt customs duties calculator to estimate customs-related costs for your shipment."],
  "/contact-ils/get-a-quote": ["Request a Freight & Logistics Quote in Egypt", "Request a freight quotation from ILS Egypt for your shipping and logistics needs. Share your shipment details with our team."],
};

export function searchSeo(canonical) {
  if (typeof canonical !== "string" || !canonical.startsWith(`${SITE_ORIGIN}/`)) return null;
  const path = canonical.slice(SITE_ORIGIN.length);
  const entry = Object.hasOwn(targetedSearchSeo, path) ? targetedSearchSeo[path] : null;
  return entry ? { title: entry[0], description: entry[1] } : null;
}
