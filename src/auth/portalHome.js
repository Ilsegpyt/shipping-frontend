// Landing page per portal, shared by ProtectedRoute (redirects) and Login (post-login navigation),
// so a user never passes through a page they cannot open.

/**
 * Only Super Admin and Supervisor FTL Operation (with FTL view permission)
 * are allowed to view or open the FTL Dashboard.
 */
export function canViewFtlDashboard(user) {
    return Boolean(
        user?.isSuperAdmin ||
        user?.role === 'SuperAdmin' ||
        user?.roleName === 'Super Admin' ||
        (
            (user?.roleName === 'Supervisor FTL Operation' || user?.role === 'Supervisor FTL Operation') &&
            user?.permissions?.includes('operations.ftl.view')
        )
    );
}

export function getPortalHome(tokenType, user) {
    switch (tokenType?.toLowerCase()) {
        case 'internal':
            if (
                user?.permissions?.includes('operations.ftl.view') &&
                !user?.permissions?.includes('reports.view') &&
                !user?.permissions?.includes('operations.view')
            ) {
                return canViewFtlDashboard(user) ? '/ftl/dashboard' : '/ftl/entry';
            }
            if (
                user?.permissions?.includes('operations.view') &&
                !user?.permissions?.includes('reports.view')
            ) {
                return '/transport/entry';
            }
            // Customs executives and the customs supervisor (no Platform Dashboard for now).
            if (
                user?.permissions?.includes('customsclearance.shipments.view') &&
                !user?.permissions?.includes('reports.view') &&
                !user?.permissions?.includes('operations.view') &&
                !user?.permissions?.includes('operations.ftl.view')
            ) {
                return '/customs-clearance/entry';
            }
            return '/dashboard';

        case 'customer':
        case 'impersonation':
            return '/customer';

        case 'subaccount':
        case 'sub_account':
            return '/subaccount';

        default:
            return '/login';
    }
}
