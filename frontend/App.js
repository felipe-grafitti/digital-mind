import React, { useEffect, useState } from 'react';
import { View, Text, TextInput, TouchableOpacity, FlatList, SafeAreaView, StyleSheet, Platform, Modal, Alert } from 'react-native';
import AsyncStorage from '@react-native-async-storage/async-storage';
import axios from 'axios';

const API = axios.create({
  baseURL: 'http://localhost:4000/api',
  timeout: 10000
});

API.interceptors.request.use(
  (config) => {
    console.log('🚀 REQUEST:', {
      method: config.method?.toUpperCase(),
      url: config.url,
      headers: config.headers,
      data: config.data
    });
    return config;
  },
  (error) => {
    console.log('❌ REQUEST ERROR:', error);
    return Promise.reject(error);
  }
);

API.interceptors.response.use(
  (response) => {
    console.log('✅ RESPONSE SUCCESS:', {
      status: response.status,
      data: response.data
    });
    return response;
  },
  (error) => {
    console.log('❌ RESPONSE ERROR:', {
      status: error.response?.status,
      data: error.response?.data,
      message: error.message,
      code: error.code
    });
    return Promise.reject(error);
  }
);

const theme = {
  bg: '#FFFFFF',
  card: '#F8FDFF',
  light: '#66C4D4',
  text: '#0A2D3F',
  accent: '#00A3B5',
  border: '#CEE8ED',
  error: '#FF6B6B'
};

export default function App() {
  const [screen, setScreen] = useState('login');
  const [token, setToken] = useState(null);
  const [me, setMe] = useState(null);
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    checkAuth();
  }, []);

  const checkAuth = async () => {
    try {
      const t = await AsyncStorage.getItem('token');
      console.log('🔑 Token no storage:', t ? 'Presente' : 'Ausente');
      if (t) {
        setToken(t);
        setScreen('home');
        await fetchMe(t);
      }
    } catch (error) {
      console.log('Erro ao verificar auth:', error);
    } finally {
      setLoading(false);
    }
  };

  const fetchMe = async (tkn) => {
    try {
      const res = await API.get('/me', { 
        headers: { Authorization: `Bearer ${tkn || token}` } 
      });
      setMe(res.data);
      console.log('👤 Usuário carregado:', res.data);
    } catch (e) {
      console.log('Erro ao buscar usuário:', e?.response?.data || e.message);
      if (e.response?.status === 401) {
        await AsyncStorage.removeItem('token');
        setToken(null);
        setMe(null);
        setScreen('login');
      }
    }
  };

  const onAuthSuccess = async (data) => {
    await AsyncStorage.setItem('token', data.token);
    setToken(data.token);
    setMe(data.user);
    setScreen('home');
  };

  const logout = async () => {
    await AsyncStorage.removeItem('token');
    setToken(null);
    setMe(null);
    setScreen('login');
  };

  if (loading) {
    return (
      <SafeAreaView style={[styles.container, {justifyContent: 'center'}]}>
        <Text style={styles.title}>Carregando...</Text>
      </SafeAreaView>
    );
  }

  return (
    <SafeAreaView style={styles.container}>
      {screen === 'login'   && <Login goSignup={() => setScreen('signup')} onSuccess={onAuthSuccess} />}
      {screen === 'signup'  && <Signup goLogin={() => setScreen('login')} onSuccess={onAuthSuccess} />}
      {screen === 'home'    && <Home token={token} me={me} goProfile={() => setScreen('profile')} logout={logout} />}
      {screen === 'profile' && <Profile token={token} me={me} refresh={() => fetchMe()} goHome={() => setScreen('home')} logout={logout} />}
    </SafeAreaView>
  );
}

function Login({ goSignup, onSuccess }) {
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [err, setErr] = useState('');

  const submit = async () => {
    setErr('');
    try {
      const res = await API.post('/auth/login', { email, password });
      onSuccess(res.data);
    } catch (e) {
      setErr(e?.response?.data?.error || 'Erro ao logar');
    }
  };

  return (
    <View style={styles.authRow}>
      <View style={styles.authCard}>
        <Text style={styles.title}>LOGIN</Text>
        <Input placeholder="Email" value={email} onChangeText={setEmail} />
        <Input placeholder="Password" value={password} onChangeText={setPassword} secureTextEntry />
        {err ? <Text style={styles.err}>{err}</Text> : null}
        <Button label="Entrar" onPress={submit} />
        <TouchableOpacity onPress={goSignup}><Text style={styles.link}>Não tem conta? Cadastre-se</Text></TouchableOpacity>
      </View>
    </View>
  );
}

function Signup({ goLogin, onSuccess }) {
  const [email, setEmail] = useState('');
  const [name, setName] = useState('');
  const [password, setPassword] = useState('');
  const [confirm, setConfirm] = useState('');
  const [err, setErr] = useState('');

  const submit = async () => {
    setErr('');
    if (password !== confirm) { setErr('Senhas não coincidem'); return; }
    try {
      const res = await API.post('/auth/register', { email, password, name });
      onSuccess(res.data);
    } catch (e) {
      setErr(e?.response?.data?.error || 'Erro ao cadastrar');
    }
  };

  return (
    <View style={styles.authRow}>
      <View style={styles.authCard}>
        <Text style={styles.title}>CADASTRO</Text>
        <Input placeholder="Email" value={email} onChangeText={setEmail} />
        <Input placeholder="Nome (opcional)" value={name} onChangeText={setName} />
        <Input placeholder="Senha" value={password} onChangeText={setPassword} secureTextEntry />
        <Input placeholder="Confirmar Senha" value={confirm} onChangeText={setConfirm} secureTextEntry />
        {err ? <Text style={styles.err}>{err}</Text> : null}
        <Button label="Cadastrar" onPress={submit} />
        <TouchableOpacity onPress={goLogin}><Text style={styles.link}>Já tem conta? Entrar</Text></TouchableOpacity>
      </View>
    </View>
  );
}

function Home({ token, me, goProfile, logout }) {
  const [posts, setPosts] = useState([]);
  const [text, setText] = useState('');
  const auth = { headers: { Authorization: `Bearer ${token}` } };

  const load = async () => {
    try {
      const res = await API.get('/posts');
      setPosts(res.data);
      console.log('📝 Posts carregados:', res.data.length);
    } catch (e) {
      console.log('Erro ao carregar posts:', e.message);
    }
  };

  const submit = async () => {
    if (!text.trim()) return;
    try {
      await API.post('/posts', { content: text }, auth);
      setText('');
      load();
    } catch (e) {
      console.log('Erro ao postar:', e.message);
    }
  };

  const deletePost = async (postId) => {
    try {
      console.log('🗑️ INICIANDO DELETE POST - ID:', postId);
      console.log('🔑 Token disponível:', !!token);
      console.log('👤 Meu ID:', me?.id);
      
      const response = await API.delete(`/posts/${postId}`, auth);
      console.log('✅ DELETE POST SUCESSO:', response.data);
      
      await load();
      alert('Post deletado com sucesso!');
    } catch (e) {
      console.log('❌ DELETE POST ERRO COMPLETO:', {
        status: e.response?.status,
        data: e.response?.data,
        message: e.message
      });
      alert(e.response?.data?.error || 'Não foi possível deletar o post');
    }
  };

  const confirmDelete = (post) => {
    console.log('🔍 Post selecionado para deletar:', post);
    
    if (me?.role === 'admin') {
      Alert.alert(
        'Deletar Post',
        `Deseja deletar o post de ${post.author_name}?`,
        [
          { 
            text: 'Cancelar', 
            style: 'cancel',
            onPress: () => console.log('❌ Delete cancelado')
          },
          { 
            text: 'Deletar', 
            style: 'destructive',
            onPress: () => {
              console.log('✅ Confirmado delete do post:', post.id);
              deletePost(post.id);
            }
          }
        ]
      );
    } else {
      Alert.alert(
        'Deletar Post',
        'Deseja deletar seu post?',
        [
          { 
            text: 'Cancelar', 
            style: 'cancel',
            onPress: () => console.log('❌ Delete cancelado')
          },
          { 
            text: 'Deletar', 
            style: 'destructive',
            onPress: () => {
              console.log('✅ Confirmado delete do post:', post.id);
              deletePost(post.id);
            }
          }
        ]
      );
    }
  };

  useEffect(() => { load(); }, []);

  return (
    <View style={{ flex: 1, width: '100%', alignItems: 'center' }}>
      <View style={styles.topBar}>
        <View style={styles.headerLeft}>
          <Text style={styles.logo}>DIGITAL MIND</Text>
          {me?.role === 'admin' && (
            <View style={styles.adminBadge}>
              <Text style={styles.adminText}>ADMIN</Text>
            </View>
          )}
        </View>
        <View style={{ flexDirection: 'row', gap: 16, alignItems: 'center' }}>
          <Text style={styles.welcomeText}>Olá, {me?.name || me?.email}</Text>
          <TouchableOpacity onPress={goProfile}>
            <Text style={styles.link}>Perfil</Text>
          </TouchableOpacity>
          <TouchableOpacity onPress={logout}>
            <Text style={styles.link}>Sair</Text>
          </TouchableOpacity>
        </View>
      </View>

      <View style={styles.feedCard}>
        <Text style={styles.subtitle}>Escreva algo</Text>
        <Input multiline numberOfLines={3} placeholder="Compartilhe um pensamento..." value={text} onChangeText={setText} />
        <Button label="Postar" onPress={submit} />
      </View>

      <FlatList
        style={{ width: '90%' }}
        contentContainerStyle={{ paddingBottom: 40 }}
        data={posts}
        keyExtractor={(it) => String(it.id)}
        ListHeaderComponent={
          <View style={styles.listHeader}>
            <Text style={styles.subtitle}>Feed</Text>
            {me?.role === 'admin' && (
              <Text style={styles.adminNote}>Modo Administrador - Você pode deletar qualquer post</Text>
            )}
          </View>
        }
        renderItem={({ item }) => (
          <View style={styles.post}>
            <View style={styles.postHeader}>
              <Text style={styles.postAuthor}>
                {item.author_name}
                {me?.role === 'admin' && (
                  <Text style={styles.adminInfo}> (ID: {item.user_id})</Text>
                )}
              </Text>
              
              {(me?.id === item.user_id || me?.role === 'admin') && (
                <TouchableOpacity 
                  style={styles.deleteButton}
                  onPress={() => {
                    console.log('🖱️ Botão de deletar clicado - Iniciando confirmação');
                    confirmDelete(item);
                  }}
                >
                  <Text style={styles.deleteButtonText}>×</Text>
                </TouchableOpacity>
              )}
            </View>
            <Text style={styles.postText}>{item.content}</Text>
            <Text style={styles.postDate}>
              {new Date(item.created_at).toLocaleDateString('pt-BR')}
            </Text>
          </View>
        )}
      />
    </View>
  );
}

function Profile({ token, me, refresh, goHome, logout }) {
  const [name, setName] = useState(me?.name || '');
  const [bio, setBio] = useState(me?.bio || '');
  const [mood, setMood] = useState(me?.mood || 5);
  const [msg, setMsg] = useState('');
  const [activeTab, setActiveTab] = useState('profile');
  const [showDeleteConfirm, setShowDeleteConfirm] = useState(false);
  const [confirmationText, setConfirmationText] = useState('');
  
  const [questionnaire, setQuestionnaire] = useState({
    sleepQuality: me?.questionnaire_data?.sleepQuality || 3,
    stressLevel: me?.questionnaire_data?.stressLevel || 3,
    energyLevel: me?.questionnaire_data?.energyLevel || 3,
    dailyChallenges: me?.questionnaire_data?.dailyChallenges || '',
    positiveMoments: me?.questionnaire_data?.positiveMoments || ''
  });

  const saveProfile = async () => {
    setMsg('');
    try {
      console.log('💾 Salvando perfil...');
      const response = await API.put('/me', { 
        name, 
        bio, 
        mood, 
        questionnaire_data: questionnaire 
      }, { 
        headers: { Authorization: `Bearer ${token}` } 
      });
      console.log('✅ Perfil salvo:', response.data);
      setMsg('Perfil atualizado!');
      refresh && refresh();
    } catch (e) {
      console.log('❌ Erro ao salvar perfil:', e.response?.data || e.message);
      setMsg('Erro ao atualizar');
    }
  };

  const saveMood = async (newMood) => {
    try {
      console.log('🎭 Salvando humor:', newMood);
      await API.put('/me/mood', { mood: newMood }, 
        { headers: { Authorization: `Bearer ${token}` } });
      setMood(newMood);
      setMsg('Humor atualizado!');
      refresh && refresh();
    } catch (e) {
      console.log('❌ Erro ao salvar humor:', e.response?.data || e.message);
      setMsg('Erro ao atualizar humor');
    }
  };

  const saveQuestionnaire = async () => {
    try {
      console.log('📋 Salvando questionário:', questionnaire);
      await API.put('/me/questionnaire', { questionnaire_data: questionnaire }, 
        { headers: { Authorization: `Bearer ${token}` } });
      setMsg('Questionário salvo!');
      refresh && refresh();
    } catch (e) {
      console.log('❌ Erro ao salvar questionário:', e.response?.data || e.message);
      setMsg('Erro ao salvar questionário');
    }
  };

  const updateQuestionnaire = (key, value) => {
    setQuestionnaire(prev => ({
      ...prev,
      [key]: value
    }));
  };

  const deleteAccount = async () => {
    try {
      setMsg('Excluindo conta...');
      console.log('🗑️ INICIANDO DELETE CONTA');
      console.log('🔑 Token disponível:', !!token);
      
      const response = await API.delete('/me', { 
        headers: { Authorization: `Bearer ${token}` } 
      });
      
      console.log('✅ DELETE CONTA SUCESSO:', response.data);
      setMsg('Conta excluída com sucesso!');
      
      setTimeout(() => {
        logout();
      }, 1500);
      
    } catch (e) {
      console.log('❌ DELETE CONTA ERRO COMPLETO:', {
        status: e.response?.status,
        data: e.response?.data,
        message: e.message
      });
      setMsg(e.response?.data?.error || 'Erro ao excluir conta. Tente novamente.');
    } finally {
      setShowDeleteConfirm(false);
      setConfirmationText('');
    }
  };

  const confirmDeleteAccount = () => {
    Alert.alert(
      '🚨 Excluir Conta Permanentemente',
      `Tem certeza que deseja excluir sua conta? Esta ação:\n\n• Remove seu perfil permanentemente\n• Exclui todos os seus posts\n• Não pode ser desfeita`,
      [
        { text: 'Cancelar', style: 'cancel' },
        {
          text: 'Continuar',
          style: 'destructive',
          onPress: () => setShowDeleteConfirm(true)
        }
      ]
    );
  };

  const moodEmojis = ['😢', '😔', '😐', '🙂', '😊', '😄', '🤩'];
  const getMoodEmoji = (moodValue) => {
    const index = Math.floor((moodValue - 1) / (9 / (moodEmojis.length - 1)));
    return moodEmojis[Math.min(index, moodEmojis.length - 1)];
  };

  return (
    <View style={{ flex: 1, alignItems: 'center', width: '100%' }}>
      <View style={styles.topBar}>
        <Text style={styles.logo}>Seu Perfil</Text>
        <TouchableOpacity onPress={goHome}><Text style={styles.link}>Voltar</Text></TouchableOpacity>
      </View>

      {showDeleteConfirm && (
        <View style={styles.modalOverlay}>
          <View style={styles.confirmationModal}>
            <Text style={styles.modalTitle}>🚨 Confirmação Final</Text>
            <Text style={styles.modalText}>
              Digite <Text style={styles.confirmText}>EXCLUIR</Text> para confirmar a exclusão permanente da sua conta:
            </Text>
            
            <TextInput
              style={styles.confirmationInput}
              placeholder="Digite EXCLUIR aqui"
              placeholderTextColor={theme.light}
              value={confirmationText}
              onChangeText={setConfirmationText}
              autoCapitalize="characters"
            />
            
            <View style={styles.modalButtons}>
              <TouchableOpacity 
                style={[styles.modalButton, styles.cancelButton]}
                onPress={() => {
                  setShowDeleteConfirm(false);
                  setConfirmationText('');
                }}
              >
                <Text style={styles.cancelButtonText}>Cancelar</Text>
              </TouchableOpacity>
              
              <TouchableOpacity 
                style={[
                  styles.modalButton, 
                  confirmationText.toUpperCase() === 'EXCLUIR' 
                    ? styles.confirmButton 
                    : styles.disabledButton
                ]}
                onPress={() => {
                  if (confirmationText.toUpperCase() === 'EXCLUIR') {
                    deleteAccount();
                  }
                }}
                disabled={confirmationText.toUpperCase() !== 'EXCLUIR'}
              >
                <Text style={styles.confirmButtonText}>
                  {confirmationText.toUpperCase() === 'EXCLUIR' ? 'Confirmar' : 'Digite EXCLUIR'}
                </Text>
              </TouchableOpacity>
            </View>
            
            <Text style={styles.warningText}>
              ⚠️ Esta ação é irreversível!
            </Text>
          </View>
        </View>
      )}

      <View style={styles.tabContainer}>
        <TouchableOpacity 
          style={[styles.tab, activeTab === 'profile' && styles.activeTab]}
          onPress={() => setActiveTab('profile')}
        >
          <Text style={[styles.tabText, activeTab === 'profile' && styles.activeTabText]}>Perfil</Text>
        </TouchableOpacity>
        <TouchableOpacity 
          style={[styles.tab, activeTab === 'mood' && styles.activeTab]}
          onPress={() => setActiveTab('mood')}
        >
          <Text style={[styles.tabText, activeTab === 'mood' && styles.activeTabText]}>Humor</Text>
        </TouchableOpacity>
        <TouchableOpacity 
          style={[styles.tab, activeTab === 'questionnaire' && styles.activeTab]}
          onPress={() => setActiveTab('questionnaire')}
        >
          <Text style={[styles.tabText, activeTab === 'questionnaire' && styles.activeTabText]}>Questionário</Text>
        </TouchableOpacity>
      </View>

      {msg ? <Text style={[styles.success, {marginBottom: 10}]}>{msg}</Text> : null}

      {activeTab === 'profile' && (
        <View style={styles.feedCard}>
          <Text style={styles.subtitle}>Informações Pessoais</Text>
          <Input placeholder="Nome" value={name} onChangeText={setName} />
          <Input placeholder="Bio" multiline numberOfLines={3} value={bio} onChangeText={setBio} />
          <Button label="Salvar Perfil" onPress={saveProfile} />
          
          <View style={styles.accountSection}>
            <Text style={styles.sectionTitle}>Gerenciamento de Conta</Text>
            
            <View style={styles.accountInfo}>
              <Text style={styles.accountInfoText}>
                <Text style={styles.infoLabel}>Email: </Text>
                {me?.email}
              </Text>
              <Text style={styles.accountInfoText}>
                <Text style={styles.infoLabel}>Tipo de conta: </Text>
                {me?.role === 'admin' ? 'Administrador' : 'Usuário'}
              </Text>
            </View>
            
            <TouchableOpacity 
              style={styles.deleteAccountButton}
              onPress={confirmDeleteAccount}
            >
              <Text style={styles.deleteAccountButtonText}>🗑️ Excluir Minha Conta</Text>
            </TouchableOpacity>
            
            <Text style={styles.deleteWarning}>
              Ao excluir sua conta, todos os seus dados e posts serão removidos permanentemente.
            </Text>
          </View>
        </View>
      )}

      {activeTab === 'mood' && (
        <View style={styles.feedCard}>
          <Text style={styles.subtitle}>Como você está se sentindo?</Text>
          
          <View style={styles.moodContainer}>
            <Text style={styles.moodEmojiLarge}>{getMoodEmoji(mood)}</Text>
            <Text style={styles.moodValue}>{mood}/10</Text>
          </View>

          <View style={styles.moodSliderContainer}>
            <Text style={styles.moodLabel}>😢 Muito Triste</Text>
            <View style={styles.moodSlider}>
              {[1, 2, 3, 4, 5, 6, 7, 8, 9, 10].map((num) => (
                <TouchableOpacity
                  key={num}
                  style={[
                    styles.moodDot,
                    mood >= num && styles.moodDotActive,
                    mood === num && styles.moodDotSelected
                  ]}
                  onPress={() => saveMood(num)}
                >
                  <Text style={styles.moodDotText}>
                    {num === 1 ? '1' : num === 10 ? '10' : ''}
                  </Text>
                </TouchableOpacity>
              ))}
            </View>
            <Text style={styles.moodLabel}>🤩 Excelente</Text>
          </View>

          <View style={styles.quickMoodContainer}>
            <Text style={styles.quickMoodTitle}>Humor Rápido:</Text>
            <View style={styles.quickMoodButtons}>
              {[1, 3, 5, 7, 9, 10].map((quickMood) => (
                <TouchableOpacity
                  key={quickMood}
                  style={styles.quickMoodButton}
                  onPress={() => saveMood(quickMood)}
                >
                  <Text style={styles.quickMoodEmoji}>{getMoodEmoji(quickMood)}</Text>
                  <Text style={styles.quickMoodText}>{quickMood}</Text>
                </TouchableOpacity>
              ))}
            </View>
          </View>
        </View>
      )}

      {activeTab === 'questionnaire' && (
        <View style={styles.feedCard}>
          <Text style={styles.subtitle}>Questionário Diário</Text>
          
          <Text style={styles.questionLabel}>Qualidade do Sono:</Text>
          <View style={styles.ratingContainer}>
            {[1, 2, 3, 4, 5].map((rating) => (
              <TouchableOpacity
                key={rating}
                style={[
                  styles.ratingButton,
                  questionnaire.sleepQuality === rating && styles.ratingButtonActive
                ]}
                onPress={() => updateQuestionnaire('sleepQuality', rating)}
              >
                <Text style={styles.ratingText}>{rating}</Text>
              </TouchableOpacity>
            ))}
          </View>
          <Text style={styles.ratingLegend}>1 (Péssimo) - 5 (Excelente)</Text>

          <Text style={styles.questionLabel}>Nível de Estresse:</Text>
          <View style={styles.ratingContainer}>
            {[1, 2, 3, 4, 5].map((rating) => (
              <TouchableOpacity
                key={rating}
                style={[
                  styles.ratingButton,
                  questionnaire.stressLevel === rating && styles.ratingButtonActive
                ]}
                onPress={() => updateQuestionnaire('stressLevel', rating)}
              >
                <Text style={styles.ratingText}>{rating}</Text>
              </TouchableOpacity>
            ))}
          </View>
          <Text style={styles.ratingLegend}>1 (Baixo) - 5 (Alto)</Text>

          <Text style={styles.questionLabel}>Nível de Energia:</Text>
          <View style={styles.ratingContainer}>
            {[1, 2, 3, 4, 5].map((rating) => (
              <TouchableOpacity
                key={rating}
                style={[
                  styles.ratingButton,
                  questionnaire.energyLevel === rating && styles.ratingButtonActive
                ]}
                onPress={() => updateQuestionnaire('energyLevel', rating)}
              >
                <Text style={styles.ratingText}>{rating}</Text>
              </TouchableOpacity>
            ))}
          </View>
          <Text style={styles.ratingLegend}>1 (Baixo) - 5 (Alto)</Text>

          <Text style={styles.questionLabel}>Desafios do Dia:</Text>
          <Input 
            multiline 
            numberOfLines={3} 
            placeholder="Quais foram seus principais desafios hoje?"
            value={questionnaire.dailyChallenges}
            onChangeText={(text) => updateQuestionnaire('dailyChallenges', text)}
          />

          <Text style={styles.questionLabel}>Momentos Positivos:</Text>
          <Input 
            multiline 
            numberOfLines={3} 
            placeholder="Quais foram os momentos bons do seu dia?"
            value={questionnaire.positiveMoments}
            onChangeText={(text) => updateQuestionnaire('positiveMoments', text)}
          />

          <Button label="Salvar Questionário" onPress={saveQuestionnaire} />
        </View>
      )}
    </View>
  );
}

function Input(props) {
  return (
    <TextInput
      {...props}
      placeholderTextColor={theme.light}
      style={[
        styles.input,
        props.multiline && { height: 100, textAlignVertical: 'top', paddingTop: 12 }
      ]}
    />
  );
}

function Button({ label, onPress }) {
  return (
    <TouchableOpacity style={styles.btn} onPress={onPress}>
      <Text style={styles.btnText}>{label}</Text>
    </TouchableOpacity>
  );
}


const styles = StyleSheet.create({
  container: { 
    flex: 1, 
    backgroundColor: theme.bg, 
    alignItems: 'center', 
    justifyContent: 'center' 
  },
  title: { 
    color: theme.accent, 
    fontSize: 22, 
    marginBottom: 16, 
    alignSelf: 'center', 
    fontWeight: '600' 
  },
  subtitle: { 
    color: theme.text, 
    fontSize: 18, 
    marginBottom: 8,
    fontWeight: '500'
  },
  err: { 
    color: theme.error, 
    marginBottom: 8,
    textAlign: 'center'
  },
  success: {
    color: theme.accent,
    textAlign: 'center',
    fontWeight: '500'
  },
  authRow: { 
    width: '100%', 
    flexDirection: Platform.OS === 'web' ? 'row' : 'column', 
    justifyContent: 'center' 
  },
  authCard: { 
    width: 420, 
    backgroundColor: theme.card, 
    padding: 24, 
    borderRadius: 14, 
    margin: 16,
    borderWidth: 1,
    borderColor: theme.border,
    shadowColor: '#000',
    shadowOffset: { width: 0, height: 2 },
    shadowOpacity: 0.1,
    shadowRadius: 4,
    elevation: 3,
  },
  input: { 
    backgroundColor: '#FFFFFF', 
    color: theme.text, 
    borderRadius: 10, 
    paddingHorizontal: 14, 
    paddingVertical: 12, 
    marginBottom: 12,
    borderWidth: 1,
    borderColor: theme.border,
    fontSize: 16,
  },
  btn: { 
    backgroundColor: theme.accent, 
    paddingVertical: 14, 
    borderRadius: 12, 
    alignItems: 'center', 
    marginTop: 8,
    shadowColor: '#000',
    shadowOffset: { width: 0, height: 2 },
    shadowOpacity: 0.1,
    shadowRadius: 4,
    elevation: 2,
  },
  btnText: { 
    color: '#FFFFFF', 
    fontWeight: '600',
    fontSize: 16
  },
  link: { 
    color: theme.accent, 
    marginTop: 10,
    textAlign: 'center',
    fontWeight: '500'
  },
  topBar: { 
    width: '95%', 
    paddingVertical: 14,
    flexDirection: 'row', 
    alignItems: 'center', 
    justifyContent: 'space-between',
    backgroundColor: theme.bg,
    borderBottomWidth: 1,
    borderBottomColor: theme.border,
  },
  logo: { 
    color: theme.accent, 
    fontWeight: '700', 
    fontSize: 18 
  },
  feedCard: { 
    width: '90%', 
    backgroundColor: theme.card, 
    padding: 20, 
    borderRadius: 14, 
    marginTop: 10, 
    marginBottom: 20,
    borderWidth: 1,
    borderColor: theme.border,
    shadowColor: '#000',
    shadowOffset: { width: 0, height: 2 },
    shadowOpacity: 0.1,
    shadowRadius: 4,
    elevation: 3,
  },
  post: { 
    width: '100%', 
    backgroundColor: theme.card, 
    padding: 16, 
    borderRadius: 12, 
    marginVertical: 6,
    borderWidth: 1,
    borderColor: theme.border,
  },
  postAuthor: { 
    color: theme.accent, 
    marginBottom: 6, 
    fontWeight: '600' 
  },
  postText: { 
    color: theme.text,
    lineHeight: 20,
  },
  headerLeft: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 10,
  },
  adminBadge: {
    backgroundColor: theme.error,
    paddingHorizontal: 8,
    paddingVertical: 4,
    borderRadius: 12,
  },
  adminText: {
    color: '#FFFFFF',
    fontSize: 10,
    fontWeight: 'bold',
  },
  welcomeText: {
    color: theme.light,
    fontSize: 14,
  },
  listHeader: {
    marginBottom: 10,
  },
  adminNote: {
    color: theme.accent,
    fontSize: 12,
    fontStyle: 'italic',
    marginTop: 4,
  },
  postHeader: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'flex-start',
    marginBottom: 8,
  },
  adminInfo: {
    color: theme.light,
    fontSize: 10,
    fontWeight: 'normal',
  },
  deleteButton: {
    width: 24,
    height: 24,
    borderRadius: 12,
    backgroundColor: '#FFEBEE',
    justifyContent: 'center',
    alignItems: 'center',
    borderWidth: 1,
    borderColor: theme.error,
  },
  deleteButtonText: {
    color: theme.error,
    fontSize: 16,
    fontWeight: 'bold',
    lineHeight: 20,
  },
  postDate: {
    color: theme.light,
    fontSize: 12,
    marginTop: 8,
    fontStyle: 'italic',
  },
  tabContainer: {
    flexDirection: 'row',
    width: '90%',
    marginBottom: 16,
    backgroundColor: theme.card,
    borderRadius: 12,
    padding: 4,
    borderWidth: 1,
    borderColor: theme.border,
  },
  tab: {
    flex: 1,
    paddingVertical: 10,
    alignItems: 'center',
    borderRadius: 8,
  },
  activeTab: {
    backgroundColor: theme.accent,
  },
  tabText: {
    color: theme.text,
    fontSize: 14,
    fontWeight: '500',
  },
  activeTabText: {
    color: '#FFFFFF',
    fontWeight: '600',
  },
  moodContainer: {
    alignItems: 'center',
    marginVertical: 20,
  },
  moodEmojiLarge: {
    fontSize: 60,
    marginBottom: 8,
  },
  moodValue: {
    color: theme.text,
    fontSize: 18,
    fontWeight: '600',
  },
  moodSliderContainer: {
    marginBottom: 25,
  },
  moodLabel: {
    color: theme.light,
    fontSize: 12,
    textAlign: 'center',
    marginBottom: 8,
  },
  moodSlider: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
    height: 40,
    marginBottom: 8,
  },
  moodDot: {
    width: 24,
    height: 24,
    borderRadius: 12,
    backgroundColor: '#FFFFFF',
    justifyContent: 'center',
    alignItems: 'center',
    borderWidth: 2,
    borderColor: theme.border
  },
  moodDotActive: {
    backgroundColor: theme.light,
  },
  moodDotSelected: {
    backgroundColor: theme.accent,
    borderColor: theme.accent,
    transform: [{ scale: 1.2 }],
  },
  moodDotText: {
    color: theme.text,
    fontSize: 10,
    fontWeight: 'bold',
  },
  quickMoodContainer: {
    marginTop: 10,
  },
  quickMoodTitle: {
    color: theme.text,
    marginBottom: 12,
    textAlign: 'center',
    fontWeight: '500'
  },
  quickMoodButtons: {
    flexDirection: 'row',
    justifyContent: 'space-around',
  },
  quickMoodButton: {
    alignItems: 'center',
    padding: 8,
    borderRadius: 8,
    backgroundColor: '#FFFFFF',
    minWidth: 50,
    borderWidth: 1,
    borderColor: theme.border
  },
  quickMoodEmoji: {
    fontSize: 20,
  },
  quickMoodText: {
    color: theme.text,
    fontSize: 12,
    marginTop: 4,
  },
  questionLabel: {
    color: theme.text,
    marginBottom: 8,
    marginTop: 16,
    fontWeight: '500',
  },
  ratingContainer: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    marginBottom: 4,
  },
  ratingButton: {
    width: 40,
    height: 40,
    borderRadius: 20,
    backgroundColor: '#FFFFFF',
    justifyContent: 'center',
    alignItems: 'center',
    borderWidth: 2,
    borderColor: theme.border
  },
  ratingButtonActive: {
    backgroundColor: theme.accent,
    borderColor: theme.accent,
  },
  ratingText: {
    color: theme.text,
    fontWeight: 'bold',
  },
  ratingLegend: {
    color: theme.light,
    fontSize: 12,
    textAlign: 'center',
    marginBottom: 8,
  },
  accountSection: {
    marginTop: 30,
    paddingTop: 20,
    borderTopWidth: 1,
    borderTopColor: theme.border,
  },
  sectionTitle: {
    color: theme.text,
    fontSize: 16,
    fontWeight: '600',
    marginBottom: 15,
  },
  accountInfo: {
    backgroundColor: '#F8FDFF',
    padding: 15,
    borderRadius: 10,
    marginBottom: 15,
    borderWidth: 1,
    borderColor: theme.border,
  },
  accountInfoText: {
    color: theme.text,
    fontSize: 14,
    marginBottom: 8,
  },
  infoLabel: {
    fontWeight: '600',
    color: theme.accent,
  },
  deleteAccountButton: {
    backgroundColor: '#FFEBEE',
    paddingVertical: 12,
    borderRadius: 10,
    alignItems: 'center',
    borderWidth: 2,
    borderColor: theme.error,
    marginBottom: 10,
  },
  deleteAccountButtonText: {
    color: theme.error,
    fontWeight: '600',
    fontSize: 16,
  },
  deleteWarning: {
    color: theme.light,
    fontSize: 12,
    textAlign: 'center',
    fontStyle: 'italic',
  },
  modalOverlay: {
    position: 'absolute',
    top: 0,
    left: 0,
    right: 0,
    bottom: 0,
    backgroundColor: 'rgba(0, 0, 0, 0.7)',
    justifyContent: 'center',
    alignItems: 'center',
    zIndex: 1000,
  },
  confirmationModal: {
    backgroundColor: theme.card,
    padding: 24,
    borderRadius: 16,
    width: '90%',
    maxWidth: 400,
    borderWidth: 2,
    borderColor: theme.error,
  },
  modalTitle: {
    color: theme.error,
    fontSize: 20,
    fontWeight: 'bold',
    textAlign: 'center',
    marginBottom: 16,
  },
  modalText: {
    color: theme.text,
    fontSize: 16,
    textAlign: 'center',
    marginBottom: 20,
    lineHeight: 22,
  },
  confirmText: {
    color: theme.error,
    fontWeight: 'bold',
    fontFamily: Platform.OS === 'ios' ? 'Courier New' : 'monospace',
  },
  confirmationInput: {
    backgroundColor: '#FFFFFF',
    color: theme.text,
    borderRadius: 8,
    paddingHorizontal: 12,
    paddingVertical: 10,
    borderWidth: 2,
    borderColor: theme.border,
    fontSize: 16,
    textAlign: 'center',
    fontWeight: 'bold',
    marginBottom: 20,
  },
  modalButtons: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    marginBottom: 10,
  },
  modalButton: {
    flex: 1,
    paddingHorizontal: 16,
    paddingVertical: 12,
    borderRadius: 8,
    marginHorizontal: 5,
    alignItems: 'center',
  },
  cancelButton: {
    backgroundColor: theme.border,
  },
  confirmButton: {
    backgroundColor: theme.error,
  },
  disabledButton: {
    backgroundColor: theme.light,
  },
  cancelButtonText: {
    color: theme.text,
    fontWeight: '600',
  },
  confirmButtonText: {
    color: '#FFFFFF',
    fontWeight: '600',
  },
  warningText: {
    color: theme.error,
    fontSize: 12,
    textAlign: 'center',
    marginTop: 15,
    fontWeight: '500',
  },
modalOverlay: {
    flex: 1,
    backgroundColor: 'rgba(0, 0, 0, 0.7)',
    justifyContent: 'center',
    alignItems: 'center',
    padding: 20,
  },
  confirmationModal: {
    backgroundColor: theme.card,
    padding: 24,
    borderRadius: 16,
    width: '100%',
    maxWidth: 400,
    borderWidth: 2,
    borderColor: theme.error,
    shadowColor: '#000',
    shadowOffset: { width: 0, height: 4 },
    shadowOpacity: 0.3,
    shadowRadius: 8,
    elevation: 10,
  },
  modalTitle: {
    color: theme.error,
    fontSize: 20,
    fontWeight: 'bold',
    textAlign: 'center',
    marginBottom: 16,
  },
  modalText: {
    color: theme.text,
    fontSize: 16,
    textAlign: 'center',
    marginBottom: 8,
    lineHeight: 22,
  },
  modalSubtext: {
    color: theme.light,
    fontSize: 14,
    textAlign: 'center',
    marginBottom: 20,
    fontStyle: 'italic',
  },
  modalButtons: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    gap: 12,
  },
  modalButton: {
    flex: 1,
    paddingVertical: 12,
    borderRadius: 8,
    alignItems: 'center',
  },
  cancelButton: {
    backgroundColor: theme.border,
  },
  confirmButton: {
    backgroundColor: theme.error,
  },
  cancelButtonText: {
    color: theme.text,
    fontWeight: '600',
    fontSize: 16,
  },
  confirmButtonText: {
    color: '#FFFFFF',
    fontWeight: '600',
    fontSize: 16,
  },
});