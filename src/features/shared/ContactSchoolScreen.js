import { Alert, Linking, Text } from 'react-native';
import { Mail, MapPin, Phone } from 'lucide-react-native';
import { api } from '../../api/client';
import { useQuery } from '../../hooks';
import { AppScreen, EmptyState, IconTile, InfoCard, ListRow, QueryBoundary } from '../../components/common';
import { layout, spacing, type } from '../../theme';

const open = (url) => Linking.openURL(url).catch(() => Alert.alert('Not available', 'No app on this phone can open this.'));

/** The school's own contact details (GET /portal/school); nothing is shown that the school did not enter. */
export function ContactSchoolScreen() {
  const q = useQuery(() => api.get('/portal/school'), []);
  return (
    <AppScreen onRefresh={q.refresh} refreshing={q.refreshing}>
      <QueryBoundary query={q}>
        {(s) => {
          const address = s.address ? [s.address.line1, s.address.line2, s.address.city, s.address.state, s.address.postalCode].filter(Boolean).join(', ') : '';
          const rows = [
            s.phone && { key: 'phone', icon: Phone, title: 'Call the school office', subtitle: s.phone, onPress: () => open(`tel:${s.phone}`) },
            s.email && { key: 'email', icon: Mail, title: 'Email the school', subtitle: s.email, onPress: () => open(`mailto:${s.email}`) },
            address && { key: 'addr', icon: MapPin, title: 'Address', subtitle: address, onPress: () => open(`geo:0,0?q=${encodeURIComponent(address)}`) },
          ].filter(Boolean);
          return (
            <>
              <Text style={[type.screenTitle, { marginBottom: spacing.xs }]} accessibilityRole="header">{s.name}</Text>
              <Text style={[type.bodySmall, { marginBottom: spacing.lg }]}>For questions about your child, contact the school office. Teachers’ personal numbers are not shared in the app.</Text>
              {rows.length ? (
                <InfoCard padded={false} style={{ paddingHorizontal: layout.cardPadding }}>
                  {rows.map((r, i) => <ListRow key={r.key} leading={<IconTile icon={r.icon} />} title={r.title} subtitle={r.subtitle} onPress={r.onPress} last={i === rows.length - 1} />)}
                </InfoCard>
              ) : (
                <EmptyState icon={Phone} title="No contact details yet" message="The school has not added its phone number or email." />
              )}
            </>
          );
        }}
      </QueryBoundary>
    </AppScreen>
  );
}
