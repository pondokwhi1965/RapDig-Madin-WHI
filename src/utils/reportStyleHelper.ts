import type { LayoutSettings, ReportDesignTheme, ReportFontFamily } from '../types';

export function getReportStyleClasses(layoutSettings: LayoutSettings | null): string {
  const theme: ReportDesignTheme = layoutSettings?.report_theme ?? 'GREEN';
  const font: ReportFontFamily = layoutSettings?.report_font ?? 'MODERN';

  const themeClass =
    theme === 'MONOCHROME'
      ? 'report-theme-monochrome'
      : theme === 'NAVY'
        ? 'report-theme-navy'
        : theme === 'GOLD'
          ? 'report-theme-gold'
          : 'report-theme-green';

  const fontClass =
    font === 'TIMES'
      ? 'report-font-times'
      : font === 'CAMBRIA'
        ? 'report-font-cambria'
        : font === 'BOOK_ANTIQUE'
          ? 'report-font-classic'
          : font === 'VERDANA'
            ? 'report-font-verdana'
            : font === 'MONTSERRAT'
              ? 'report-font-montserrat'
              : font === 'POPPINS'
                ? 'report-font-poppins'
                : 'report-font-modern';

  return `${themeClass} ${fontClass}`;
}
