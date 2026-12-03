export default function LookupDatalists({
  lookups,
}) {
  return (
    <>
      <datalist id="vehicles-lookup-datalist">
        {Array.from(
          new Set(
            (lookups.vehicles || [])
              .map((v) => (v.carNumber || '').trim())
              .filter((cn) => {
                if (!cn || cn.length < 2) return false;
                // Exclude junk like single repeated letters: eeee, rrrrrrr, فففف, ههه
                if (cn.split('').every((c) => c === cn[0])) return false;
                const low = cn.toLowerCase();
                if (['test', 'تجربة', 'تجربه', 'null', 'undefined', 'asd', 'asdf'].includes(low)) return false;
                return true;
              })
          )
        )
          .sort((a, b) => a.localeCompare(b, 'ar', { numeric: true }))
          .map((carNum) => (
            <option key={carNum} value={carNum}>
              {carNum}
            </option>
          ))}
      </datalist>

      <datalist id="drivers-lookup-datalist">
        {Array.from(
          new Map(
            (lookups.drivers || [])
              .filter((d) => {
                const name = (d.name || '').trim();
                if (!name || name.length < 2) return false;
                if (name.split('').every((c) => c === name[0])) return false;
                const low = name.toLowerCase();
                if (['test', 'تجربة', 'تجربه', 'null', 'undefined', 'asd', 'asdf'].includes(low)) return false;
                return true;
              })
              .map((d) => [d.name.trim(), d])
          ).values()
        )
          .sort((a, b) => (a.name || '').localeCompare(b.name || '', 'ar'))
          .map((d) => (
            <option key={d.id || d.name} value={d.name.trim()}>
              {d.name.trim()} {d.mobileNumber ? `(${d.mobileNumber.trim()})` : ''}
            </option>
          ))}
      </datalist>
    </>
  );
}
