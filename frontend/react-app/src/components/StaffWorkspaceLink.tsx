import { Link } from 'react-router-dom';
import { SecondaryButton } from './Buttons';

type StaffWorkspaceLinkProps = {
  className?: string;
};

export function StaffWorkspaceLink({ className = '' }: StaffWorkspaceLinkProps) {
  return (
    <Link to="/staff" className={`inline-block no-underline hover:no-underline ${className}`}>
      <SecondaryButton type="button">← Staff workspace</SecondaryButton>
    </Link>
  );
}
