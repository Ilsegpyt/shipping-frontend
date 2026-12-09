import {
    LayoutDashboard,
    Users,
    Building2,
    UserRoundCog,
    FileText,
    MapPin,
    BriefcaseBusiness,
    FileCheck,
    FilePlus2,
    UserPlus,
    Phone,
    ShieldCheck,
    Ship,
    FileSpreadsheet,
    Database,
    Truck,
    Container,
    Handshake,
    Banknote,
} from "lucide-react";
import {
    CUSTOMS_PERMISSIONS,
    canAccessCustomsReportType,
    canViewCustomsDashboard,
    canViewCustomsFinance,
    canViewCustomsSupplementary,
    hasPermission,
} from "../../services/customsClearanceService";
import { canViewFtlDashboard } from "../../auth/portalHome";

export const getInternalNavigation = (user) => [
    {
        section: "Main",
        items: [
            {
                label: "Dashboard",
                path: "/dashboard",
                permission: "reports.view",
                icon: LayoutDashboard,
            },
        ],
    },
    {
        section: "Operations",
        items: [
            {
                label: "Trucking",
                icon: Truck,
                subItems: [
                    {
                        label: "Transport Dashboard",
                        path: "/transport/dashboard",
                        isVisible: (user) => Boolean(
                            user?.isSuperAdmin ||
                            user?.role === "SuperAdmin" ||
                            user?.roleName === "Super Admin"
                        ),
                        icon: Ship,
                    },
                    {
                        label: "Transport Data Entry",
                        path: "/transport/entry",
                        permission: "operations.view",
                        icon: FileSpreadsheet,
                    },
                ],
            },
            {
                label: "FTL",
                icon: Container,
                subItems: [
                    {
                        label: "FTL Dashboard",
                        path: "/ftl/dashboard",
                        permission: "operations.ftl.view",
                        isVisible: canViewFtlDashboard,
                        icon: LayoutDashboard,
                    },
                    {
                        label: "FTL Data Entry",
                        path: "/ftl/entry",
                        permission: "operations.ftl.view",
                        isVisible: (user) => Boolean(
                            user?.isSuperAdmin ||
                            user?.role === "SuperAdmin" ||
                            user?.roleName === "Super Admin" ||
                            user?.permissions?.includes("operations.ftl.view")
                        ),
                        icon: FileSpreadsheet,
                    },
                ],
            },
            {
                label: "Customs Clearance",
                icon: FileCheck,
                subItems: [
                    {
                        label: "Customs Dashboard",
                        path: "/customs-clearance/dashboard",
                        permission: CUSTOMS_PERMISSIONS.view,
                        isVisible: (user) => canViewCustomsDashboard(user),
                        icon: LayoutDashboard,
                    },
                    {
                        label: "Customs Data Entry",
                        path: "/customs-clearance/entry",
                        permission: CUSTOMS_PERMISSIONS.view,
                        isVisible: (user) => hasPermission(user, CUSTOMS_PERMISSIONS.view),
                        icon: FileSpreadsheet,
                    },
                    {
                        label: "Supplementary Data",
                        path: "/customs-clearance/supplementary",
                        permission: CUSTOMS_PERMISSIONS.view,
                        isVisible: (user) =>
                            canViewCustomsSupplementary(user) &&
                            hasPermission(user, CUSTOMS_PERMISSIONS.view) &&
                            canAccessCustomsReportType(user, "OceanImport"),
                        icon: FilePlus2,
                    },
                    {
                        label: "Customs Finance",
                        path: "/customs-clearance/finance",
                        permission: CUSTOMS_PERMISSIONS.financeView,
                        isVisible: (user) => canViewCustomsFinance(user),
                        icon: Banknote,
                    },
                ],
            },
        ],
    },
    {
        section: "Management",
        items: [
            {
                label: "Users",
                path: "/users",
                permission: "identity.users.view",
                icon: Users,
            },
            {
                label: "Account Managers",
                path: "/account-manager-assignments",
                permission: "identity.users.view",
                icon: UserRoundCog,
            },
            {
                label: "Customers",
                path: "/customers",
                permission: "customers.view",
                icon: Building2,
            },
            {
                label: "Transporters",
                path: "/transporters",
                permission: "transporters.transporters.view",
                icon: Handshake,
            },

            // Roles
            {
                label: "Roles",
                path: "/roles",
                permission: "identity.roles.manage",
                icon: ShieldCheck,
            },

            ...(user?.roleName === "Super Admin"
                ? [
                    {
                        label: "Operations Lookups",
                        path: "/operations-lookups",
                        icon: Database,
                    },
                    {
                        label: "Content Management",
                        path: "/content",
                        icon: FileText,
                    },
                    {
                        label: "Locations",
                        path: "/locations",
                        icon: MapPin,
                    },
                    {
                        label: "Agents Opportunities",
                        path: "/agent-opportunities",
                        icon: BriefcaseBusiness,
                    },
                    {
                        label: "Quotations",
                        path: "/quotations",
                        icon: FileCheck,
                    },
                    {
                        label: "Recruitments Requests",
                        path: "/recruitments",
                        icon: UserPlus,
                    },
                    {
                        label: "Contact Us",
                        path: "/contact-inquiries",
                        icon: Phone,
                    },
                ]
                : []),

            // Scoped Destinations-only access to Operations Lookups (non-Super-Admin).
            ...(user?.roleName !== "Super Admin" &&
            user?.permissions?.includes("operations.destinations.manage")
                ? [
                    {
                        label: "Destinations",
                        path: "/operations-lookups",
                        permission: "operations.destinations.manage",
                        icon: MapPin,
                    },
                ]
                : []),
        ],
    },
];
