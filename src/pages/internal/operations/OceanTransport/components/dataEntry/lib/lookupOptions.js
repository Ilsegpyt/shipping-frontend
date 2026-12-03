import { sortPortsWithPriority } from '../../../constants';

export function buildCustomerOptions(customers) {
  return (customers || []).map((c) => ({
    value: c.customerId || c.id,
    label: c.companyName || c.name,
    item: c,
  }));
}

export function buildShippingLineOptions(shippingLines) {
  return (shippingLines || []).map((l) => ({
    value: l.id,
    label: l.abbreviation ? `${l.abbreviation} - ${l.name}` : l.name,
    sublabel: l.abbreviation,
    searchStr: `${l.abbreviation || ''} ${l.name || ''}`,
    item: l,
  }));
}

export function buildShippingLineFilterOptions(shippingLines) {
  return (shippingLines || []).map((l) => ({
    value: l.name,
    label: l.abbreviation ? `${l.abbreviation} - ${l.name}` : l.name,
    sublabel: l.abbreviation,
    searchStr: `${l.abbreviation || ''} ${l.name || ''}`,
    item: l,
  }));
}

export function buildPortOptions(ports) {
  const sorted = sortPortsWithPriority(ports || []);
  return sorted.map((p) => {
    const code = (p.code || '').toUpperCase();
    let alias = '';
    if (code === 'EGAIS' || code === 'EGSOK' || code === 'EGSKN') alias = 'sokhna sukhna السخنة السخنه';
    else if (code === 'EGADA') alias = 'adabiya adabiyah الأدبية الادبية الادبيه الأدبيه';
    else if (code === 'EGALY') alias = 'alexandria iskandariya إسكندرية اسكندرية اسكندريه الإسكندرية';
    else if (code === 'EGEDK') alias = 'dekheila dekhela الدخيلة الدخيله';
    else if (code === 'EGAKI' || code === 'EGAMO') alias = 'abu kir abukir أبوقير ابو قير ابوقير';
    else if (code === 'EGPSE') alias = 'port said east east port said tafreaa بورسعيد شرق شرق بورسعيد تفريعة';
    else if (code === 'EGPSD' || code === 'EGPSW') alias = 'port said port said west بورسعيد بورسعيد غرب';
    else if (code === 'EGDAM') alias = 'damietta دمياط';

    return {
      value: p.id,
      label: p.code ? `${p.name} (${p.code})` : p.name,
      sublabel: p.code,
      searchStr: `${p.name || ''} ${p.code || ''} ${alias}`.trim(),
      item: p,
    };
  });
}

export function buildPortTerminalOptions(portTerminals) {
  return (portTerminals || []).map((t) => ({
    value: t.id,
    label: t.code ? `${t.name} (${t.code})` : t.name,
    sublabel: t.code,
    searchStr: `${t.name || ''} ${t.code || ''} ${t.arabicName || ''}`.trim(),
    portId: t.portId,
    item: t,
  }));
}

export function buildDestinationOptions(destinations) {
  return (destinations || []).map((d) => {
    const name = typeof d === 'string' ? d : d.name;
    return { value: name, label: name };
  });
}

export function buildTransporterOptions(transporters) {
  return (transporters || []).map((t) => ({
    value: t.id || t.name,
    label: t.name,
    item: t,
  }));
}
