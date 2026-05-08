import React from 'react';
import { NavigationContainer } from '@react-navigation/native';
import { createNativeStackNavigator } from '@react-navigation/native-stack';
import SignInScreen from '../screens/SignInScreen';
import FileListScreen from '../screens/FileListScreen';
import PDFViewerScreen from '../screens/PDFViewerScreen';

export type RootStackParamList = {
  SignIn: undefined;
  FileList: undefined;
  PDFViewer: { fileId: string; fileName: string; localPath: string };
};

const Stack = createNativeStackNavigator<RootStackParamList>();

export default function AppNavigator() {
  return (
    <NavigationContainer>
      <Stack.Navigator initialRouteName="SignIn" screenOptions={{ headerShown: false }}>
        <Stack.Screen name="SignIn" component={SignInScreen} />
        <Stack.Screen name="FileList" component={FileListScreen} />
        <Stack.Screen name="PDFViewer" component={PDFViewerScreen} />
      </Stack.Navigator>
    </NavigationContainer>
  );
}
