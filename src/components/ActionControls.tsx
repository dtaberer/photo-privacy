import React from "react";
import {
  Button,
  ButtonGroup,
  OverlayTrigger,
  Tooltip,
  Spinner,
} from "react-bootstrap";
import { FaDownload, FaSync } from "react-icons/fa";

interface ActionControlsProps {
  onClickRefreshHandler: () => void;
  onClickDownloadHandler: () => void;
  busy?: boolean;
  disabled?: boolean;
  downloadDisabled?: boolean;
}


export const ActionControls: React.FC<ActionControlsProps> = ({
  onClickRefreshHandler,
  onClickDownloadHandler,
  busy,
  disabled,
  downloadDisabled,
}) => {

  return (
    <ButtonGroup aria-label="Preview actions" className="action-btn-group">
      {/* Scrub first (left) */}
      <OverlayTrigger
        placement="bottom"
        overlay={<Tooltip id="tt-refresh">Refresh</Tooltip>}
      >
        <Button
          className="action-btn"
          size="sm"
          variant="outline-secondary"
          aria-label="Scrub Image"
          onClick={onClickRefreshHandler}
          disabled={disabled || busy}
        >
          {busy ? (
            <Spinner
              as="span"
              animation="border"
              role="status"
              aria-hidden
              size="sm"
              className="me-1"
            />
          ) : (
            <FaSync className="me-1" />
          )}
          <span className="d-none d-sm-inline">Scrub Image</span>
        </Button>
      </OverlayTrigger>

      {/* Download second (right) */}
      <OverlayTrigger
        placement="bottom"
        overlay={<Tooltip id="tt-dl">Download Scrubbed Image</Tooltip>}
      >
        <Button
          className="action-btn"
          size="sm"
          variant="outline-secondary"
          aria-label="Download scrubbed"
          onClick={onClickDownloadHandler}
          disabled={disabled || busy || downloadDisabled}
        >
          <FaDownload className="me-1" />
          <span className="d-none d-sm-inline">Download</span>
        </Button>
      </OverlayTrigger>
    </ButtonGroup>
  );
};

export default React.memo(ActionControls);
