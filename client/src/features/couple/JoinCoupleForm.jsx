import { useState } from 'react';
import { useNavigate } from 'react-router-dom';
import { coupleApi } from '../../api/couple.api.js';
import { useAuth } from '../../context/AuthContext.jsx';
import { useSpace } from '../../context/SpaceContext.jsx';
import { useToast } from '../../context/ToastContext.jsx';
import { useSubmit } from '../../hooks/useSubmit.js';
import FormField from '../../components/common/FormField.jsx';
import ErrorMessage from '../../components/common/ErrorMessage.jsx';
import InviteProblem, { isInviteProblem } from './InviteProblem.jsx';

export default function JoinCoupleForm({ initialCode = '' }) {
  const { refreshUser } = useAuth();
  const { reloadSpaces, setMode } = useSpace();
  const showToast = useToast();
  const navigate = useNavigate();
  const [code, setCode] = useState(initialCode);

  const join = useSubmit(async () => {
    await coupleApi.join(code);
    await Promise.all([reloadSpaces(), refreshUser()]);
    setMode('couple');
    showToast('התחברתם!');
    navigate('/', { replace: true });
  });

  return (
    <form
      className="form"
      onSubmit={(e) => {
        e.preventDefault();
        join.run();
      }}
    >
      <FormField
        label="הקוד שקיבלת"
        required
        dir="ltr"
        autoCapitalize="characters"
        autoComplete="off"
        maxLength={16}
        value={code}
        onChange={(e) => setCode(e.target.value.toUpperCase())}
      />
      {isInviteProblem(join.error) ? <InviteProblem error={join.error} /> : <ErrorMessage error={join.error} />}
      <button className="btn block" disabled={join.pending}>
        {join.pending ? 'מתחבר...' : 'הצטרפות'}
      </button>
    </form>
  );
}
