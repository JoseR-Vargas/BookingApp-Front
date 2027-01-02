import { countryOptions } from '../../utils/country.js';
import { LABEL_CLASSES, SELECT_NATIVE_CLASSES, SELECT_TOGGLE_CLASSES } from './controls.js';
import Select from './Select.jsx';

/** The country of a business (spec 60). `codes` are the ones offered; by default, all of them. */
export default function CountrySelect({ value, onChange, codes, ariaLabel = 'País', className = '' }) {
  return (
    <div className={className}>
      <span className={LABEL_CLASSES}>País</span>
      <Select
        ariaLabel={ariaLabel}
        placeholder="Elige un país"
        toggleClassName={SELECT_TOGGLE_CLASSES}
        nativeClassName={SELECT_NATIVE_CLASSES}
        plainOptions
        options={countryOptions(codes)}
        value={value}
        onChange={onChange}
      />
    </div>
  );
}
