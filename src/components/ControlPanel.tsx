import { FiCreditCard, FiUser, FiMinus, FiPlus, FiInfo, FiRotateCcw } from "react-icons/fi";
import { memo, useId, type CSSProperties } from "react";
import { Card, Form, Badge, OverlayTrigger, Tooltip } from "react-bootstrap";

export type ControlPanelProps = {
  controlName: string;
  count?: number;
  minConfidence?: number;
  defaults?: { BLUR_DENSITY: number; CONFIDENCE_THRESHOLD: number; FEATHER_PX: number };
  blurVal: number;
  setBlurVal: (v: number) => void;
  confVal: number;
  setThreshVal: (v: number) => void;
  featherVal: number;
  setFeatherVal: (v: number) => void;
  busy?: boolean;
};

function ControlPanel({
  controlName,
  count = 0,
  defaults,
  minConfidence = 0,
  blurVal,
  setBlurVal,
  confVal,
  setThreshVal,
  featherVal,
  setFeatherVal,
  busy = false,
}: ControlPanelProps) {
  const Icon = controlName.toLowerCase().includes("face") || controlName.toLowerCase().includes("facial")
    ? FiUser : FiCreditCard;

  return (
    <Card className="shadow-sm border-0 mb-3 control-panel-card" role="group" aria-label={controlName}>
      <Card.Body>
        <div className="studio-section">
          <Icon aria-hidden="true" />
          <Card.Title as="p" className="mb-0">{controlName}</Card.Title>
          <Badge bg="secondary">{count}</Badge>
          {defaults && (
            <button className="studio-reset" type="button" disabled={busy}
              aria-label={`Reset ${controlName} to defaults`}
              onClick={() => {
                setBlurVal(defaults.BLUR_DENSITY);
                setThreshVal(defaults.CONFIDENCE_THRESHOLD);
                setFeatherVal(defaults.FEATHER_PX);
              }}>
              <FiRotateCcw aria-hidden="true" /> Reset
            </button>
          )}
        </div>
        <Adjustment group={controlName} label="Blur Strength" help="Increase the blur radius to obscure more detail." min={1} max={80}
          value={blurVal} onChange={setBlurVal} busy={busy} />
        <Adjustment group={controlName} label="Confidence" unit="%"
          help={`Minimum ${Math.round(minConfidence * 100)}%. Higher values blur fewer matches and may leave sensitive details visible.`}
          min={Math.round(minConfidence * 100)} max={100}
          value={Math.round(confVal * 100)} onChange={(v) => setThreshVal(v / 100)} busy={busy} />
        <Adjustment group={controlName} label="Edge Softness" help="Soften the transition between the blurred area and the surrounding photo." min={0} max={100}
          value={Math.round(featherVal)} onChange={setFeatherVal} busy={busy} />
      </Card.Body>
    </Card>
  );
}

type AdjustmentProps = {
  group: string;
  label: string;
  help: string;
  unit?: "px" | "%";
  min: number;
  max: number;
  value: number;
  onChange: (value: number) => void;
  busy: boolean;
};

function Adjustment({ group, label, help, unit = "px", min, max, value, onChange, busy }: AdjustmentProps) {
  const id = useId();
  const style = { "--min": min, "--max": max, "--value": value } as CSSProperties;
  return (
    <div className="control-row">
      <div className="studio-label">
        <label htmlFor={id}>{label}</label>
        <OverlayTrigger placement="auto" trigger={["hover", "focus"]}
          overlay={<Tooltip id={id + "-tip"}>{help}</Tooltip>}>
          <button type="button" aria-label={`About ${label} for ${group}`}
            aria-describedby={id + "-hint"}
            onKeyDown={(event) => { if (event.key === "Escape") event.currentTarget.blur(); }}>
            <FiInfo aria-hidden="true" />
          </button>
        </OverlayTrigger>
        <span id={id + "-hint"} className="visually-hidden">{help}</span>
      </div>
      <div className="control-slider">
        <Form.Range id={id} min={min} max={max} step={1} value={value}
          className="themed-range" style={style} disabled={busy}
          aria-describedby={id + "-hint"}
          aria-valuetext={unit === "%" ? value + "%" : value + " pixels"}
          onChange={(event) => onChange(event.currentTarget.valueAsNumber)} />
      </div>
      <div className="studio-stepper">
        <button type="button" aria-label={`Decrease ${label} for ${group}`}
          disabled={busy || value <= min} onClick={() => onChange(Math.max(min, value - 1))}>
          <FiMinus aria-hidden="true" />
        </button>
        <output htmlFor={id} aria-label={`${group} ${label} value`}>
          {value + unit}
        </output>
        <button type="button" aria-label={`Increase ${label} for ${group}`}
          disabled={busy || value >= max} onClick={() => onChange(Math.min(max, value + 1))}>
          <FiPlus aria-hidden="true" />
        </button>
      </div>
    </div>
  );
}

export default memo(ControlPanel);
