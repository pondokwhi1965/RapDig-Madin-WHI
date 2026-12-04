import React from 'react';
import type { FooterTextStyle } from '../../types';

interface ReportFooterBlockProps {
  footerDataUrl: string | null;
  footerText?: string | null;
  footerStyle?: FooterTextStyle;
  className?: string;
}

export const DEFAULT_FOOTER_TEXT_STYLE: FooterTextStyle = {
  bold: false,
  italic: false,
  font_size_px: 11,
  align: 'center',
};

/**
 * Renders the configurable report footer banner and styled text across print pages.
 */
export const ReportFooterBlock: React.FC<ReportFooterBlockProps> = ({
  footerDataUrl,
  footerText,
  footerStyle,
  className = 'border-t border-slate-200 pt-3 space-y-1.5',
}) => {
  const style = footerStyle ?? DEFAULT_FOOTER_TEXT_STYLE;
  const alignClass =
    style.align === 'left'
      ? 'text-left'
      : style.align === 'right'
        ? 'text-right'
        : 'text-center';

  return (
    <div className={className}>
      {footerDataUrl && (
        <img
          src={footerDataUrl}
          alt="Footer"
          className="max-h-12 mx-auto object-contain"
        />
      )}
      {footerText && (
        <p
          className={`text-slate-500 whitespace-pre-line ${alignClass}`}
          style={{
            fontSize: `${style.font_size_px}px`,
            fontWeight: style.bold ? 700 : 400,
            fontStyle: style.italic ? 'italic' : 'normal',
          }}
        >
          {footerText}
        </p>
      )}
    </div>
  );
};
