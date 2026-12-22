import { Phone } from 'lucide-react-native';
import { IconTile, InfoCard, ListRow } from '../../components/common';
import { layout } from '../../theme';
import { AnnouncementsScreen } from '../shared/AnnouncementsScreen';

/**
 * Parent "Messages": the school's notices for this family, read-only (DESIGNAPP 6.8: no fake
 * chat when the backend has only notices), plus a way to contact the school office.
 */
export function MessagesScreen({ navigation }) {
  return (
    <AnnouncementsScreen
      header={
        <InfoCard padded={false} style={{ paddingHorizontal: layout.cardPadding }}>
          <ListRow leading={<IconTile icon={Phone} tone="info" />} title="Contact the school" subtitle="Phone, email and address of the school office" onPress={() => navigation.navigate('ContactSchool')} last />
        </InfoCard>
      }
    />
  );
}
