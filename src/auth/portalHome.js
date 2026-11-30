// Landing page per portal, shared by ProtectedRoute (redirects) and Login (post-login navigation),
// so a user never passes through a page they cannot open.
export function getPortalHome(tokenType, user) {
    switch (tokenType?.toLowerCase()) {
        case 'internal':
            if (
                user?.permissions?.includes('operations.ftl.view') &&
                !user?.permissions?.includes('reports.view') &&
                !user?.permissions?.includes('operations.view')
            ) {
                return '/ftl/dashboard';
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
