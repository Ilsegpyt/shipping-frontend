import { createContext, useContext } from 'react';

// The provider lives in AuthProvider.jsx; this file only holds the context and its hook,
// so React Fast Refresh keeps working (a file should export only components or only non-components).
export const AuthContext = createContext(null);

export function useAuth() {
    return useContext(AuthContext);
}
