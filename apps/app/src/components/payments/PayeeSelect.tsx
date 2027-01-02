import { payeeKeyOf, type PayeeRow } from "@/lib/payees";
import { shortAddress } from "@tpl/shared/format";
import { chainName, HUB_SELECTOR, SPOKE_SELECTOR } from "@tpl/shared/policy";

import { Select } from "@tpl/ui/atoms";
import { Field } from "@tpl/ui/molecules/Field";

/** The approved payees, by chain. */
export function PayeeSelect({ payees, value, onChange }: { payees: PayeeRow[]; value: string; onChange: (key: string) => void }) {
  return (
    <Field label="Pay to">
      <Select value={value} onChange={(e) => onChange(e.target.value)}>
        <option value="">Choose an approved payee</option>
        {[HUB_SELECTOR, SPOKE_SELECTOR].map((selector) => (
          <optgroup key={selector.toString()} label={`On ${chainName(selector)}`}>
            {payees
              .filter((p) => p.chainSelector === selector)
              .map((p) => (
                <option key={payeeKeyOf(p)} value={payeeKeyOf(p)}>
                  {shortAddress(p.payee)} ({p.payee})
                </option>
              ))}
          </optgroup>
        ))}
      </Select>
    </Field>
  );
}
