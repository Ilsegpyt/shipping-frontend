import { getPortPriorityRank, sortPortsWithPriority } from '../pages/internal/operations/OceanTransport/constants';

// Shared port helpers for Ocean Transport and Customs Clearance dropdowns.
// Egyptian ports (code "EG…") are the only valid Import POD / Export POL; foreign POD / POW keep all world ports.

/** Arabic / English search aliases for the main Egyptian ports, so smart search works in both languages. */
export function portSearchAlias(p) {
  const code = String(p?.code || '').toUpperCase();
  if (code === 'EGAIS' || code === 'EGSOK' || code === 'EGSKN') return 'sokhna sukhna السخنة السخنه';
  if (code === 'EGADA') return 'adabiya adabiyah الأدبية الادبية الادبيه الأدبيه';
  if (code === 'EGALY') return 'alexandria iskandariya إسكندرية اسكندرية اسكندريه الإسكندرية';
  if (code === 'EGEDK') return 'dekheila dekhela الدخيلة الدخيله';
  if (code === 'EGAKI' || code === 'EGAMO') return 'abu kir abukir أبوقير ابو قير ابوقير';
  if (code === 'EGPSE') return 'port said east east port said tafreaa بورسعيد شرق شرق بورسعيد تفريعة';
  if (code === 'EGPSD' || code === 'EGPSW') return 'port said port said west بورسعيد بورسعيد غرب';
  if (code === 'EGDAM') return 'damietta دمياط';
  return '';
}

/** Egyptian port: code starts with "EG"; a port without a code is matched by its well-known name. */
export function isEgyptianPort(p) {
  if (!p) return false;
  const code = String(p.code || '').trim().toUpperCase();
  if (code) return code.startsWith('EG');
  return getPortPriorityRank(p) < 9999;
}

/** Egyptian ports only, in the usual priority order (Sokhna, Adabiya, Alexandria, …). */
export const egyptianPorts = (ports = []) => sortPortsWithPriority((ports || []).filter(isEgyptianPort));

export { sortPortsWithPriority };
