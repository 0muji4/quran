import { css } from '../../../../styled-system/css';

interface Props {
  label: string;
}

const dividerClass = css({
  display: 'flex',
  alignItems: 'center',
  gap: '4',
  color: 'onSurfaceVariant',
  textStyle: 'bodyMedium',
  '&::before, &::after': {
    content: '""',
    flex: '1',
    height: '[1px]',
    backgroundColor: 'outlineVariant'
  }
});

export function Divider({ label }: Props) {
  return <div className={dividerClass}>{label}</div>;
}
