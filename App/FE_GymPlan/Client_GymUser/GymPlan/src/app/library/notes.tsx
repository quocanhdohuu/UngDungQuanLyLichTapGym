import { SharedHeader } from "@/components/common/shared-header";
import {
  NOTE_CATEGORIES,
  NoteCategory,
  TRAINING_NOTES,
} from "@/data/library-content";
import { router } from "expo-router";
import { useMemo, useState } from "react";
import { Pressable, ScrollView, StyleSheet, Text, TextInput, View } from "react-native";
import { SafeAreaView } from "react-native-safe-area-context";

const colors = {
  background: "#0D1112",
  card: "#1B1F20",
  cardRaised: "#202628",
  line: "#2A3133",
  text: "#F0F2EF",
  muted: "#A6B0A9",
  green: "#8CFF2E",
  amber: "#FBBF24",
  red: "#FF8A80",
};

export default function LibraryNotesScreen() {
  const [selectedCategory, setSelectedCategory] = useState<"ALL" | NoteCategory>("ALL");
  const [search, setSearch] = useState("");
  const [expandedId, setExpandedId] = useState<string | null>(TRAINING_NOTES[0]?.id ?? null);

  const visibleNotes = useMemo(() => {
    const q = search.trim().toLowerCase();
    return TRAINING_NOTES.filter((item) => {
      const matchCat = selectedCategory === "ALL" || item.category === selectedCategory;
      const matchSearch =
        !q ||
        `${item.title} ${item.summary} ${item.bullets.join(" ")}`.toLowerCase().includes(q);
      return matchCat && matchSearch;
    });
  }, [selectedCategory, search]);

  return (
    <SafeAreaView edges={["top"]} style={styles.screen}>
      <ScrollView showsVerticalScrollIndicator={false} contentContainerStyle={styles.content}>
        <SharedHeader
          title="Lưu Ý Cần Biết"
          parentHorizontalPadding={16}
          parentTopPadding={12}
          onBack={() => (router.canGoBack() ? router.back() : router.replace("/library" as any))}
          onAvatarPress={() => router.replace("/profile")}
        />

        <Text style={styles.eyebrow}>AN TOÀN • KỸ THUẬT • PHỤC HỒI</Text>
        <Text style={styles.heading}>Các lưu ý cần biết</Text>
        <Text style={styles.intro}>
          Tổng hợp những nguyên tắc quan trọng giúp bạn tập luyện hiệu quả, bền bỉ và hạn chế tối đa chấn thương.
        </Text>

        {/* Tìm kiếm */}
        <View style={styles.searchBox}>
          <Text style={styles.searchIcon}>🔍</Text>
          <TextInput
            value={search}
            onChangeText={setSearch}
            placeholder="Tìm lưu ý: khởi động, thở, lưng dưới, nước..."
            placeholderTextColor={colors.muted}
            style={styles.searchInput}
          />
          {search.length > 0 && (
            <Pressable onPress={() => setSearch("")} hitSlop={8}>
              <Text style={styles.clearText}>✕</Text>
            </Pressable>
          )}
        </View>

        {/* Lọc nhóm lưu ý */}
        <ScrollView
          horizontal
          showsHorizontalScrollIndicator={false}
          contentContainerStyle={styles.filterRow}
        >
          {NOTE_CATEGORIES.map((cat) => {
            const active = selectedCategory === cat.id;
            return (
              <Pressable
                key={cat.id}
                style={[styles.filterPill, active && styles.filterPillActive]}
                onPress={() => setSelectedCategory(cat.id)}
              >
                <Text style={[styles.filterText, active && styles.filterTextActive]}>
                  {cat.label}
                </Text>
              </Pressable>
            );
          })}
        </ScrollView>

        <View style={styles.list}>
          {visibleNotes.map((note) => {
            const isExpanded = expandedId === note.id;
            const isWarning = note.priority === "WARNING";

            return (
              <Pressable
                key={note.id}
                style={[
                  styles.noteCard,
                  isWarning && styles.warningCard,
                ]}
                onPress={() => setExpandedId(isExpanded ? null : note.id)}
              >
                <View style={styles.noteTop}>
                  <View style={styles.iconWrap}>
                    <Text style={styles.noteIcon}>{note.icon}</Text>
                  </View>
                  <View style={{ flex: 1 }}>
                    <View style={styles.metaRow}>
                      <Text
                        style={[
                          styles.categoryLabel,
                          isWarning && { color: colors.amber },
                        ]}
                      >
                        {note.categoryLabel.toUpperCase()}
                      </Text>
                      <Text style={styles.toggleText}>
                        {isExpanded ? "Thu gọn ˆ" : "Xem chi tiết ›"}
                      </Text>
                    </View>
                    <Text style={styles.noteTitle}>{note.title}</Text>
                  </View>
                </View>

                <Text style={styles.noteSummary}>{note.summary}</Text>

                {isExpanded && (
                  <View style={styles.bulletBox}>
                    {note.bullets.map((bullet, idx) => (
                      <View key={idx} style={styles.bulletRow}>
                        <Text
                          style={[
                            styles.bulletDot,
                            isWarning && { color: colors.amber },
                          ]}
                        >
                          •
                        </Text>
                        <Text style={styles.bulletText}>{bullet}</Text>
                      </View>
                    ))}
                  </View>
                )}
              </Pressable>
            );
          })}

          {visibleNotes.length === 0 && (
            <View style={styles.emptyBox}>
              <Text style={styles.emptyText}>Không tìm thấy lưu ý phù hợp.</Text>
            </View>
          )}
        </View>

        <View style={styles.futureBanner}>
          <Text style={styles.futureBannerText}>
            📌 Nội dung lưu ý &amp; hướng dẫn chuyên sâu sẽ tiếp tục được cập nhật bổ sung từ hệ thống quản trị.
          </Text>
        </View>
      </ScrollView>
    </SafeAreaView>
  );
}

const styles = StyleSheet.create({
  screen: {
    flex: 1,
    backgroundColor: colors.background,
  },
  content: {
    paddingHorizontal: 16,
    paddingTop: 12,
    paddingBottom: 64,
  },
  eyebrow: {
    color: colors.green,
    fontSize: 11,
    fontWeight: "900",
    letterSpacing: 0.6,
  },
  heading: {
    color: colors.text,
    fontSize: 24,
    fontWeight: "900",
    marginTop: 4,
  },
  intro: {
    color: colors.muted,
    fontSize: 13,
    lineHeight: 19,
    marginTop: 5,
    marginBottom: 14,
  },
  searchBox: {
    flexDirection: "row",
    alignItems: "center",
    backgroundColor: colors.cardRaised,
    borderWidth: 1,
    borderColor: colors.line,
    borderRadius: 12,
    paddingHorizontal: 12,
    height: 44,
    marginBottom: 12,
    gap: 8,
  },
  searchIcon: {
    fontSize: 15,
  },
  searchInput: {
    flex: 1,
    color: colors.text,
    fontSize: 14,
  },
  clearText: {
    color: colors.muted,
    fontSize: 16,
    paddingHorizontal: 4,
  },
  filterRow: {
    gap: 8,
    paddingBottom: 14,
  },
  filterPill: {
    paddingHorizontal: 14,
    paddingVertical: 7,
    borderRadius: 16,
    backgroundColor: colors.cardRaised,
    borderWidth: 1,
    borderColor: colors.line,
  },
  filterPillActive: {
    backgroundColor: colors.green,
    borderColor: colors.green,
  },
  filterText: {
    color: colors.muted,
    fontSize: 12,
    fontWeight: "700",
  },
  filterTextActive: {
    color: "#0D1508",
    fontWeight: "900",
  },
  list: {
    gap: 12,
  },
  noteCard: {
    backgroundColor: colors.card,
    borderRadius: 15,
    padding: 15,
    borderWidth: 1,
    borderColor: colors.line,
  },
  warningCard: {
    borderColor: "#6B4F1D",
    backgroundColor: "#1B1914",
  },
  noteTop: {
    flexDirection: "row",
    alignItems: "flex-start",
    gap: 12,
    marginBottom: 8,
  },
  iconWrap: {
    width: 40,
    height: 40,
    borderRadius: 12,
    backgroundColor: colors.cardRaised,
    alignItems: "center",
    justifyContent: "center",
  },
  noteIcon: {
    fontSize: 20,
  },
  metaRow: {
    flexDirection: "row",
    justifyContent: "space-between",
    alignItems: "center",
    marginBottom: 4,
  },
  categoryLabel: {
    color: colors.green,
    fontSize: 10,
    fontWeight: "900",
    letterSpacing: 0.5,
  },
  toggleText: {
    color: colors.muted,
    fontSize: 11,
    fontWeight: "700",
  },
  noteTitle: {
    color: colors.text,
    fontSize: 15,
    fontWeight: "800",
    lineHeight: 20,
  },
  noteSummary: {
    color: colors.muted,
    fontSize: 12,
    lineHeight: 18,
  },
  bulletBox: {
    marginTop: 12,
    paddingTop: 12,
    borderTopWidth: 1,
    borderTopColor: colors.line,
    gap: 7,
  },
  bulletRow: {
    flexDirection: "row",
    alignItems: "flex-start",
    gap: 8,
  },
  bulletDot: {
    color: colors.green,
    fontSize: 14,
    fontWeight: "900",
    lineHeight: 19,
  },
  bulletText: {
    flex: 1,
    color: colors.text,
    fontSize: 13,
    lineHeight: 19,
  },
  emptyBox: {
    padding: 28,
    alignItems: "center",
    backgroundColor: colors.card,
    borderRadius: 14,
    borderWidth: 1,
    borderColor: colors.line,
  },
  emptyText: {
    color: colors.muted,
    fontSize: 13,
  },
  futureBanner: {
    marginTop: 18,
    backgroundColor: colors.cardRaised,
    borderRadius: 12,
    padding: 12,
    borderWidth: 1,
    borderColor: colors.line,
  },
  futureBannerText: {
    color: colors.muted,
    fontSize: 12,
    lineHeight: 18,
  },
});
